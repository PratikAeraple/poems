"use client";

export function BookPrintButton() {
  return <button className="button secondary book-print-control" type="button" onClick={() => window.print()}>Print preview</button>;
}
