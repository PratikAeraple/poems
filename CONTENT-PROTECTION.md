# Content protection

Published public poems use a configurable browser-deterrence policy stored in the `SiteSetting` row keyed `content-protection`. The default is Maximum practical: it scopes selection, context-menu, copy/cut, drag, shortcut and print restrictions to the poem text, and displays a repeated author/domain watermark. The authorized administrator page is `/admin/settings/content-protection`; changes are same-origin checked, require an active administrator session, and write an audit event.

The presets are Standard, Strict, Maximum, and Custom. Maximum can optionally conceal the poem when its tab is hidden. This is a visibility preference only, not screenshot detection. Watermark opacity and rotation are bounded server-side. The warning is configurable. Print replacement is applied only when printing restriction is enabled.

These measures are deterrence, not a security boundary. A browser must receive public text and cannot reliably prevent screenshots, screen recording, OCR, transcription, developer tools, or extraction by a determined reader. The application does not claim otherwise. It does not detect screenshots or treat tab changes as evidence of capture. Reader forms and administrator editing remain outside the protected poem selector.

No per-session personal watermark, protection-event analytics, bot classification, or external Turnstile integration is implemented by this settings page.
