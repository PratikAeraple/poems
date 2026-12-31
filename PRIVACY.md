# Privacy

Readers can browse public writing without an account. Optional, first-party analytics are off until a reader chooses **Accept analytics**. Decline is equally available, and the footer's Analytics preferences link reopens the choice. Withdrawing consent deletes detailed analytics rows associated with that browser's signed random visitor reference. Necessary administrator session cookies are separate.

After consent, the site records a random visitor/session reference, internal page paths and titles, approximate active visible time, maximum scroll milestones, coarse device/browser/operating-system category, screen and viewport dimensions, language, timezone, colour preference, and allowlisted UTM source/medium/campaign plus referring domain. It does not record passwords, form values, keystrokes, clipboard contents, camera/microphone data, external browsing history, or raw IP addresses. It does not collect city, ISP, or location; those are not inferred. No external analytics service or advertising tracker is used.

Detailed sessions and visitor records older than 90 days are removed by the existing scheduler; sessions inactive for more than 30 minutes are marked ended. Deleting cookies, private browsing, or using another browser/device can make return estimates incomplete. Aggregates are calculated from retained details; long-term aggregate storage and a separate data-request workflow are not implemented.

Only authenticated administrators can view analytics. Admin page tracking is excluded. The dashboard identifies page opens as views, visible active time as an estimate, and scroll milestones as progress signals rather than evidence that a poem was read. Location is unavailable in this implementation. Shared Docker ingress means forwarded client metadata cannot currently be authenticated at the app boundary, so it is intentionally not stored.

Published writing is stored to serve the site. Drafts and private writing are not included in public pages, search, sitemap, or public metadata. Reader accounts, contact, comments, guestbook, and private reader messaging are not currently active.
