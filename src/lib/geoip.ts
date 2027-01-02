import "server-only";

import { stat } from "node:fs/promises";
import { isIP } from "node:net";
import maxmind, { type AsnResponse, type CityResponse, type Reader } from "maxmind";
import { classifyGeoDatabase, mayUseGeoDatabase, type GeoDatabaseStatus } from "@/lib/geoip-policy";

type OpenEntry<T extends CityResponse | AsnResponse> = { fingerprint: string; reader: Reader<T> };
let cityEntry: OpenEntry<CityResponse> | null = null;
let asnEntry: OpenEntry<AsnResponse> | null = null;
const cityOpenings = new Map<string, Promise<OpenEntry<CityResponse>>>();
const asnOpenings = new Map<string, Promise<OpenEntry<AsnResponse>>>();

function databasePath(kind: "city" | "asn") {
  return process.env[kind === "city" ? "POEMS_GEOLITE_CITY_DB" : "POEMS_GEOLITE_ASN_DB"]?.trim() ?? "";
}

async function inspect(path: string): Promise<GeoDatabaseStatus> {
  if (!path) return classifyGeoDatabase(null);
  try {
    const info = await stat(path);
    return classifyGeoDatabase({ isFile: info.isFile(), size: info.size, modifiedAt: info.mtimeMs });
  } catch {
    return classifyGeoDatabase(null);
  }
}

export async function geoDatabaseStatus() {
  const [city, asn] = await Promise.all([inspect(databasePath("city")), inspect(databasePath("asn"))]);
  return { city, asn, collectionEnabled: false as const, reason: "trusted_origin_boundary_unverified" as const };
}

async function openCity(path: string, fingerprint: string) {
  if (cityEntry?.fingerprint === fingerprint) return cityEntry;
  const pending = cityOpenings.get(fingerprint);
  if (pending) return pending;
  const opening = maxmind.open<CityResponse>(path).then((reader) => {
    cityEntry = { fingerprint, reader };
    return cityEntry;
  }).finally(() => { cityOpenings.delete(fingerprint); });
  cityOpenings.set(fingerprint, opening);
  return opening;
}

async function openAsn(path: string, fingerprint: string) {
  if (asnEntry?.fingerprint === fingerprint) return asnEntry;
  const pending = asnOpenings.get(fingerprint);
  if (pending) return pending;
  const opening = maxmind.open<AsnResponse>(path).then((reader) => {
    asnEntry = { fingerprint, reader };
    return asnEntry;
  }).finally(() => { asnOpenings.delete(fingerprint); });
  asnOpenings.set(fingerprint, opening);
  return opening;
}

/**
 * Lookup is deliberately not called by analytics ingestion yet. The caller must
 * provide an address obtained from a separately verified project-only proxy
 * boundary; a forwarded request header is never sufficient for this parameter.
 * Coordinates and the input address are never returned or persisted here.
 */
export async function lookupApproximateGeography(verifiedOriginAddress: string | null, boundaryVerified = false) {
  if (!boundaryVerified || !verifiedOriginAddress) return { state: "disabled" as const, location: null };
  if (!isIP(verifiedOriginAddress)) return { state: "invalid_address" as const, location: null };
  const cityPath = databasePath("city");
  const cityStatus = await inspect(cityPath);
  if (!mayUseGeoDatabase(boundaryVerified, cityStatus.state)) return { state: "database_unavailable" as const, location: null };
  try {
    const city = await openCity(cityPath, `${cityPath}:${cityStatus.updatedAt}:${cityStatus.ageDays}`);
    const result = city.reader.get(verifiedOriginAddress);
    if (!result) return { state: "unknown" as const, location: null };
    const asnPath = databasePath("asn");
    const asnStatus = await inspect(asnPath);
    let network: { number: number | null; organization: string | null } = { number: null, organization: null };
    if (asnStatus.state === "present") {
      const asn = await openAsn(asnPath, `${asnPath}:${asnStatus.updatedAt}:${asnStatus.ageDays}`);
      const match = asn.reader.get(verifiedOriginAddress);
      if (match) network = { number: Number.isSafeInteger(match.autonomous_system_number) ? match.autonomous_system_number : null, organization: match.autonomous_system_organization?.slice(0, 120) ?? null };
    }
    return { state: "approximate" as const, location: {
      countryCode: result.country?.iso_code?.slice(0, 2) ?? null,
      country: result.country?.names.en?.slice(0, 80) ?? null,
      region: result.subdivisions?.[0]?.names.en?.slice(0, 80) ?? null,
      city: result.city?.names.en?.slice(0, 80) ?? null,
      timezone: result.location?.time_zone?.slice(0, 80) ?? null,
      network,
    } };
  } catch {
    return { state: "database_unavailable" as const, location: null };
  }
}
