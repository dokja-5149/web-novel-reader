# Novelume change history

## 2.2.2 · Android code 8

- Short horizontal touch swipes now complete a page turn. Pulling back or cancelling keeps your place.
- The reader keeps the current spread visible while the next PDF loads and reuses rendered pages after the animation.

## 2.2.1 · Android code 7

- Hold one book and choose Rename directly. Single-book Edit includes the title. Bulk editing keeps titles separate.
- Added hold progress, animated selection feedback, staggered shelf arrivals, drawer reveals, journal transitions, bookmark feedback and reader controls that slide into view.
- Added motion limits and tests for mouse and touch renaming, saved reading data and motion preferences.

## 2.2.0 · Android code 6

- Hold a cover, list row or spine to select it and access all book actions. Movement cancels the hold.
- My Books is the default destination for unfiled books. Existing IDs and progress stay intact. Choose a library for one file, an entire batch or individual files before importing.
- Back links connect the chapter drawer, search, read aloud, annotation tools and journal. Compact journal entries keep page and edit controls on one line.
- Selecting the current chapter preserves the current view. Other visited chapters have saved positions, including page offsets in Scroll mode. Repagination can shift the visible line.
- Added import, journal, resume and touch gesture regression tests.

## 2.1.1 · Android code 5

- Moved library switching, shelf styles, spine density and selection to Sort. Select one book and open Details to rename, edit, export or delete it.
- Separated chapters and bookmarks into tabs. Added compact reading shortcuts, page numbers and a current chapter indicator. Fixed links to headings after skipped whitespace.
- Replaced raw voice identifiers with language names, regional variants and speaker numbers. Existing voice IDs remain usable for playback.
- Added desktop and mobile navigation tests with simulated speech providers.

## 2.1.0 · Android code 4

- Switch libraries without duplicating files. Existing books remain under Unassigned. Import, create, rename, merge, move or remove library names.
- Read vertical titles in Spine Shelf with responsive rows or fixed densities of 4, 6, 8 or 10. Classic Grid remains the default.
- Select books across all four layouts. Edit common fields, move to a new or existing library, or review and permanently remove selected books. Android back exits selection. Desktop supports ranges and select-all.
- Preserve empty libraries and membership in snapshots. Added regression tests for data retention, filtering, deletion, responsive rows and backup restoration.

## 2.0.1 · Android code 3

- Added direct folder, collection, series, genre and category filters, settings navigation and page counter formats. Reject duplicate shortcut assignments.
- Check same-sized legacy imports and process new duplicate fingerprints in 4 MiB chunks. Discard superseded PDF loads. Limit zoom prefetching and avoid redundant repagination when closing a dialog.
- Validate numeric preferences on restore. Keep Android volume control available in annotation mode.
- Added touch layout and back-order tests, a legacy database fixture, extended metadata restores and conditional write conflict tests.
- Updated installation and signing guidance. No public host or sync service is bundled.

## 2.0.0 · Android code 2

- Preserved the existing Classic Grid, launcher asset, IndexedDB v1 stores and application ID. Added a wooden shelf and compact rows with lazy covers. Added statuses, metadata, reading filters, bulk collection edits and digest-based duplicate detection.
- Added automatic, single and double layouts alongside continuous scroll. The existing fold engine can wait for PDF bitmaps. Added horizontal and vertical slides, fade, instant turns, timing, sound, auto-scroll and focus controls.
- Split Android immersive system bars from browser fullscreen. Added an Android Capacitor plugin for screen wake, volume keys, haptics, offline speech and save-as. Existing file inputs invoke the WebView picker. Added Ctrl-wheel and pinch PDF scaling.
- Added font import, spacing and margin controls, custom colours, darker themes, per-book preferences, PDF inversion, detected and manual crop previews, and reflow resume.
- Added search snippets, annotations, labelled bookmarks, manual chapter headings, character records, journal search and export, word definitions, and sentence-by-sentence narration.
- Added optional generated atmospheres and audio, local calendar history, named constellations, expanded JSON restore and an encrypted snapshot transport. Release workflow verifies the APK and checks both published files.

## Limits and manual QA

- Use a real Android device to check OS insets, gesture navigation, interrupting a turn, the system picker, speech, haptics, hardware keys, WebView restart and actual signing compatibility. Validate Brave, Chrome and Edge separately. A granted wake lock depends on browser policy.
- PDF image-only pages have no OCR. Fixed pages use a contained canvas in the spread and may show unused space with mixed aspect ratios. Inversion affects pictures too. Search highlights, selection and typography require text view. Highlights use the browser Custom Highlight API and a single page per selection. Changing source text can move stored offsets.
- Search is capped at 10,000 matches with the first 150 listed. Full text pagination, PDF reflow, backup and sync can consume significant time or memory. Uploaded font files remain local. Android export passes base64 through the bridge, so very large libraries need device testing.
- The local dictionary is a small glossary. Optional online lookup sends only the selected term as the query. Browser speech may use the browser provider. Android requires an installed offline voice. Pause resumes at a sentence boundary.
- History samples displayed pages and chapter advances. Reading time stops after two minutes without interaction except during narration. Counts are estimates. Mark books completed manually. Folder names are flat labels. Constellations use the completion date recorded by the app.
- Sync is a manual encrypted snapshot, not continuous background replication. It compares IDs or matching file contents, prompts for differing whole records, and requires a compatible external service. No live backend was tested.
