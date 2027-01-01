"use client";

import { useState, type FormEvent } from "react";

type PublicComment = { id: string; displayName: string; body: string; createdAt: string; createdAtLabel: string; replies: PublicComment[] };

export function PoemComments({ slug, comments }: { slug: string; comments: PublicComment[] }) {
  const [name, setName] = useState("");
  const [body, setBody] = useState("");
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);
  const [replyTo, setReplyTo] = useState<PublicComment | null>(null);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setPending(true); setMessage(""); setError(false);
    try {
      const website = new FormData(event.currentTarget).get("website");
      const response = await fetch(`/api/poems/${encodeURIComponent(slug)}/comments`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, body, parentId: replyTo?.id, website }), cache: "no-store" });
      if (!response.ok) {
        const result = await response.json().catch(() => ({})) as { error?: string };
        setError(true);
        setMessage(response.status === 429 ? "Please wait a minute before sending another comment." : result.error === "invalid_comment" ? "Add a name and a comment between 5 and 2,000 characters." : "Your comment could not be sent. Please try again.");
        return;
      }
      setName(""); setBody(""); setReplyTo(null); setMessage("Thank you. Your comment is waiting for review and is not public yet.");
    } catch {
      setError(true); setMessage("Your comment could not be sent. Check your connection and try again.");
    } finally { setPending(false); }
  }
  return <section className="poem-comments" aria-labelledby="poem-comments-title"><h2 id="poem-comments-title">Leave a response</h2><p>Comments and replies are reviewed before they appear. This form does not ask for an email address.</p>
    <form className="poem-comment-form" onSubmit={submit}>{replyTo ? <p className="reply-context">Replying to {replyTo.displayName}<button type="button" className="text-link" onClick={() => setReplyTo(null)}>Cancel reply</button></p> : null}<label htmlFor="comment-name">Display name<input id="comment-name" value={name} onChange={(event) => setName(event.target.value)} required maxLength={80} autoComplete="nickname" /></label><label htmlFor="comment-body">Comment<textarea id="comment-body" value={body} onChange={(event) => setBody(event.target.value)} required minLength={5} maxLength={2000} rows={5} /></label><label className="comment-honeypot" aria-hidden="true">Website<input name="website" tabIndex={-1} autoComplete="off" /></label><button className="button" type="submit" disabled={pending}>{pending ? "Sending…" : replyTo ? "Submit reply for review" : "Submit for review"}</button>{message ? <p className={error ? "form-error" : "comment-success"} role="status">{message}</p> : null}</form>
    <div className="poem-comment-list">{comments.length ? comments.map((comment) => <article className="poem-comment" key={comment.id}><header><strong>{comment.displayName}</strong><time dateTime={comment.createdAt}>{comment.createdAtLabel}</time></header><p>{comment.body}</p><button className="text-link" type="button" onClick={() => { setReplyTo(comment); setMessage(""); }}>Reply</button>{comment.replies.length ? <div className="poem-comment-replies">{comment.replies.map((reply) => <article className="poem-comment" key={reply.id}><header><strong>{reply.displayName}</strong><time dateTime={reply.createdAt}>{reply.createdAtLabel}</time></header><p>{reply.body}</p></article>)}</div> : null}</article>) : <p className="field-hint">No approved comments yet.</p>}</div>
  </section>;
}
