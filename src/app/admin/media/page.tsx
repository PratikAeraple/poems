import Image from "next/image";
import { AdminShell } from "@/components/admin-shell";
import { MediaUploadForm } from "@/components/media-upload-form";
import { updateMediaAssetAction } from "@/app/admin/actions";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function MediaLibraryPage({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string }> }) {
  const admin = await requireAdmin();
  const query = await searchParams;
  const assets = await db.mediaAsset.findMany({ orderBy: { createdAt: "desc" }, take: 100, select: { id: true, originalName: true, mimeType: true, sizeBytes: true, altText: true, caption: true, isPublic: true, createdAt: true } });
  return <AdminShell title="Media library" admin={admin}><div className="admin-page-title"><div><p className="eyebrow">Private image storage</p><h2>Media library</h2><p>Images remain private unless you explicitly mark them public. Public files are still served without cross-origin caching.</p></div></div>{query.saved ? <p className="notice" role="status">Media details saved.</p> : null}{query.error ? <p className="form-error" role="alert">{query.error === "in-use" ? "This image is used in published or scheduled writing. Keep it public or remove it from that writing first." : "Check the media details and try again."}</p> : null}<MediaUploadForm />{assets.length ? <div className="media-grid">{assets.map((asset) => <article className="panel media-card" key={asset.id}><Image src={"/api/media/" + asset.id} alt={asset.altText || ""} width={420} height={300} unoptimized /><div><h3>{asset.originalName}</h3><p>{asset.mimeType} · {(asset.sizeBytes / 1024).toFixed(0)} KiB · {asset.isPublic ? "Public" : "Private"}</p><p>Added {new Intl.DateTimeFormat("en-CA", { dateStyle: "medium", timeZone: "America/Toronto" }).format(asset.createdAt)}</p><code>/api/media/{asset.id}</code></div><form className="form-stack" action={updateMediaAssetAction}><input type="hidden" name="id" value={asset.id} /><label>Alternative text<input name="altText" maxLength={300} defaultValue={asset.altText} /></label><label>Caption<input name="caption" maxLength={500} defaultValue={asset.caption} /></label><label>Access<select name="isPublic" defaultValue={String(asset.isPublic)}><option value="false">Private · administrator only</option><option value="true">Public · accessible by direct URL</option></select></label><button className="button secondary" type="submit">Save media details</button></form></article>)}</div> : <div className="panel-empty"><h3>No images uploaded</h3><p>Uploaded images will appear here for review and access control.</p></div>}</AdminShell>;
}
