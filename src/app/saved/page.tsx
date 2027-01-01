import type { Metadata } from "next";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { SavedPoemsList } from "@/components/saved-poems-list";

export const metadata: Metadata = { title: "Saved poems", description: "Your privately saved poem links in this browser." };

export default function SavedPoemsPage() {
  return <div className="shell"><SiteHeader /><main className="simple-page saved-page"><p className="eyebrow">Your reading list · this browser only</p><h1>Saved poems</h1><p className="page-intro">This list stays in your browser. It does not create an account or analytics profile.</p><SavedPoemsList /></main><SiteFooter /></div>;
}
