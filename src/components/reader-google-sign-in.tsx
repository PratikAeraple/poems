import Link from "next/link";
import { readerGoogleConfig } from "@/lib/reader-google-oauth";

export function ReaderGoogleSignIn() {
  if (!readerGoogleConfig()) return null;
  return <div className="reader-google-sign-in"><span>or</span><Link className="button secondary" href="/api/readers/google/start">Continue with Google</Link></div>;
}
