import Image from "next/image";
import Link from "next/link";
import { Prisma } from "@prisma/client";
import { AdminShell } from "@/components/admin-shell";
import { MediaUploadForm } from "@/components/media-upload-form";
import { MediaTransformForm } from "@/components/media-transform-form";
import { deleteMediaAssetAction, updateMediaAssetAction } from "@/app/admin/actions";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { ConfirmForm } from "@/components/confirm-form";

export const dynamic = "force-dynamic";
const PAGE_SIZE = 24;

type Query = { saved?: string; deleted?: string; cleanup?: string; error?: string; q?: string; access?: string; folder?: string; page?: string };

export default async function MediaLibraryPage({ searchParams }: { searchParams: Promise<Query> }) {
  const admin = await requireAdmin();
  const query = await searchParams;
  const search = (query.q ?? "").trim().slice(0, 80);
  const access = query.access === "public" || query.access === "private" ? query.access : "all";
  const folder = (query.folder ?? "").trim().slice(0, 60);
  const requestedPage = Number(query.page ?? "1");
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? Math.min(requestedPage, 100_000) : 1;
  const where = {
    ...(search ? { OR: [
      { originalName: { contains: search, mode: "insensitive" as const } },
      { altText: { contains: search, mode: "insensitive" as const } },
      { caption: { contains: search, mode: "insensitive" as const } },
    ] } : {}),
    ...(access === "all" ? {} : { isPublic: access === "public" }),
    ...(folder ? { folder } : {}),
  };
  const [total, summary, folders] = await Promise.all([
    db.mediaAsset.count({ where }),
    db.mediaAsset.aggregate({ _count: { _all: true }, _sum: { sizeBytes: true } }),
    db.mediaAsset.findMany({ where: { folder: { not: "" } }, distinct: ["folder"], orderBy: { folder: "asc" }, select: { folder: true }, take: 1000 }),
  ]);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const shownPage = Math.min(page, pages);
  const assets = await db.mediaAsset.findMany({ where, orderBy: [{ createdAt: "desc" }, { id: "desc" }], skip: (shownPage - 1) * PAGE_SIZE, take: PAGE_SIZE, select: { id: true, originalName: true, mimeType: true, sizeBytes: true, altText: true, caption: true, folder: true, isPublic: true, createdAt: true } });
  const usage = assets.length ? await db.$queryRaw<{ id: string; poemCount: bigint; revisionCount: bigint; bookCount: bigint }[]>`
    SELECT m.id,
      (SELECT COUNT(*)::bigint FROM "Poem" p WHERE p."contentJson"::text LIKE '%' || '/api/media/' || m.id || '%') AS "poemCount",
      (SELECT COUNT(*)::bigint FROM "PoemRevision" r WHERE r."contentJson"::text LIKE '%' || '/api/media/' || m.id || '%') AS "revisionCount",
      (SELECT COUNT(*)::bigint FROM "BookEntry" b WHERE b."contentJson"::text LIKE '%' || '/api/media/' || m.id || '%') AS "bookCount"
    FROM "MediaAsset" m WHERE m.id IN (${Prisma.join(assets.map((asset) => asset.id))})
  ` : [];
  const usageById = new Map(usage.map((item) => [item.id, { poems: Number(item.poemCount), revisions: Number(item.revisionCount), books: Number(item.bookCount) }]));
  const pageUrl = (next: number) => {
    const params = new URLSearchParams();
    if (search) params.set("q", search);
    if (access !== "all") params.set("access", access);
    if (folder) params.set("folder", folder);
    params.set("page", String(next));
    return `/admin/media?${params.toString()}`;
  };
  return <AdminShell title="Media library" admin={admin}>
    <div className="admin-page-title"><div><p className="eyebrow">Private image storage</p><h2>Media library</h2><p>Images remain private unless you explicitly mark them public. References include current poems and saved revisions.</p></div></div>
    {query.saved ? <p className="notice" role="status">Media details saved.</p> : null}
    {query.deleted ? <p className="notice" role="status">Image removed from the library.{query.cleanup === "pending" ? " Its file could not be removed automatically; the host owner may need to clean up the orphaned file." : ""}</p> : null}
    {query.error ? <p className="form-error" role="alert">{query.error === "in-use" ? "This image is used in published or scheduled writing. Keep it public or remove it from that writing first." : query.error === "delete-in-use" ? "This image is still referenced by current writing, saved revisions, or book snapshots. Remove the image from each version before deleting it." : "Check the media details and try again."}</p> : null}
    <MediaUploadForm />
    <datalist id="media-folder-options">{folders.map(({ folder: name }) => <option key={name} value={name} />)}</datalist>
    <section className="panel media-library-controls" aria-label="Media library filters">
      <form method="get" className="form-row">
        <div className="field"><label htmlFor="media-search">Search images</label><input id="media-search" name="q" type="search" defaultValue={search} maxLength={80} placeholder="Filename, alternative text, or caption" /></div>
        <div className="field"><label htmlFor="media-access">Access</label><select id="media-access" name="access" defaultValue={access}><option value="all">All images</option><option value="private">Private</option><option value="public">Public</option></select></div>
        <div className="field"><label htmlFor="media-folder-filter">Folder</label><select id="media-folder-filter" name="folder" defaultValue={folder}><option value="">All folders</option>{folders.map(({ folder: name }) => <option key={name} value={name}>{name}</option>)}</select></div>
        <button className="button secondary" type="submit">Filter images</button>
      </form>
      <p className="field-hint">{total} matching of {summary._count._all} stored images · {(summary._sum.sizeBytes ?? 0) / (1024 * 1024) < 1 ? `${((summary._sum.sizeBytes ?? 0) / 1024).toFixed(0)} KiB` : `${((summary._sum.sizeBytes ?? 0) / (1024 * 1024)).toFixed(1)} MiB`} total library storage</p>
    </section>
    {assets.length ? <>
      <div className="media-grid">{assets.map((asset) => {
        const refs = usageById.get(asset.id) ?? { poems: 0, revisions: 0, books: 0 };
        return <article className="panel media-card" key={asset.id}>
          <Image src={`/api/media/${asset.id}`} alt={asset.altText || ""} width={420} height={300} unoptimized />
          <div><h3>{asset.originalName}</h3><p>{asset.mimeType} · {(asset.sizeBytes / 1024).toFixed(0)} KiB · {asset.isPublic ? "Public" : "Private"} · {asset.folder || "Unfiled"}</p><p>Added {new Intl.DateTimeFormat("en-CA", { dateStyle: "medium", timeZone: "America/Toronto" }).format(asset.createdAt)}</p><p className="media-reference-count">Current writing: {refs.poems} · saved revisions: {refs.revisions} · book snapshots: {refs.books}</p><code>/api/media/{asset.id}</code></div>
          <MediaTransformForm id={asset.id} />
          <form className="form-stack" action={updateMediaAssetAction}><input type="hidden" name="id" value={asset.id} /><label>Folder<input name="folder" maxLength={60} title="Start with a letter or number; use letters, numbers, spaces, periods, underscores, apostrophes, or hyphens." defaultValue={asset.folder} list="media-folder-options" /></label><label>Alternative text<input name="altText" maxLength={300} defaultValue={asset.altText} /></label><label>Caption<input name="caption" maxLength={500} defaultValue={asset.caption} /></label><label>Access<select name="isPublic" defaultValue={String(asset.isPublic)}><option value="false">Private · administrator only</option><option value="true">Public · accessible by direct URL</option></select></label><button className="button secondary" type="submit">Save media details</button></form>
          {refs.poems === 0 && refs.revisions === 0 && refs.books === 0 ? <ConfirmForm className="media-delete-form" action={deleteMediaAssetAction} message={`Permanently delete “${asset.originalName}”? This cannot be undone.`}><input type="hidden" name="id" value={asset.id} /><button className="button danger-outline" type="submit">Delete unused image</button></ConfirmForm> : <p className="field-hint">Deletion is disabled while this image appears in writing, saved revisions, or book snapshots.</p>}
        </article>;
      })}</div>
      <nav className="analytics-pagination" aria-label="Media library pages"><span>Page {shownPage} of {pages}</span>{shownPage > 1 ? <Link className="button secondary" href={pageUrl(shownPage - 1)}>Previous</Link> : null}{shownPage < pages ? <Link className="button secondary" href={pageUrl(shownPage + 1)}>Next</Link> : null}</nav>
    </> : <div className="panel-empty"><h3>{summary._count._all ? "No images match" : "No images uploaded"}</h3><p>{summary._count._all ? "Change the search or access filter to see more images." : "Uploaded images will appear here for review and access control."}</p></div>}
  </AdminShell>;
}
