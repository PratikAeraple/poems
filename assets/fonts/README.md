# PDF export fonts

The static TrueType fonts in this directory are Noto Sans Gurmukhi, Noto Serif Devanagari, and Noto Nastaliq Urdu from `googlefonts/noto-fonts` commit `ffebf8c1ee449e544955a7e813c54f9b73848eac`. Their source project's SIL Open Font License 1.1 is included as `OFL-LICENSE.txt`.

The source fonts are bundled for author-only PDF exports and are copied into the production image by the Dockerfile. PDFKit embeds a selected font subset for each supported writing script. PDFKit's shaping and language coverage are not a substitute for desktop publishing software; review multilingual and RTL PDFs before printing. The DOCX export remains available when a word processor is needed for final script shaping.
