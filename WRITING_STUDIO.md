# Writing studio

The administrator writing form stores allowlisted Tiptap JSON as its canonical rich representation and updates a plain-text companion for search and compatibility. It supports the current heading, inline mark, alignment, line-spacing, indentation, Unicode and stanza features documented in the editor UI.

The phone toolbar opens from a compact button and confines its controls to a scrollable panel with touch-sized controls. Desktop retains the visible sticky toolbar. Desktop and phone preview modes render the current structured editor document, selected title and language, configured site author, and a switchable light/dark reading surface. These are client-side previews; published visibility, protection, metadata, scheduling and other save fields still come from the server-side publishing form.

Unsubmitted writing is debounced into `sessionStorage` in the current browser tab. The bounded record contains only title, slug, language, structured poem text and save time; it is not sent to a server or analytics. On reload, the author can explicitly restore or discard the record. It expires after seven days, and browsers may remove tab session storage when a tab is closed. A successful save clears recovery for the saved poem. The mechanism is not cross-device backup and does not replace saving drafts.

Run `npm run test:unit` for structured recovery validation. The isolated Playwright workflow covers reload/recovery and mobile preview behaviour.
