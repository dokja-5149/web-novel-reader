# Novelume

A personal browser bookshelf for PDF, DRM-free EPUB, plain text and Markdown. Start with an empty shelf and import documents, or write a story with your own cover. No account or server is required.

## Start reading

Use Node.js 20 or newer to build the self-contained reader.

```sh
npm ci
npm run build
```

Open **dist/Novelume.html** in a modern browser. It includes the fonts, PDF.js worker and EPUB decompression code, so it can run offline. For development, serve this folder as a static site and open index.html. The source version loads pinned dependencies from jsDelivr. To serve the offline version, host the generated HTML instead.

## Library

- Choose **Add book** or drop multiple files onto the shelf. Use the menu on a cover to change its title, author or image, edit a story, download the original or delete a book.
- In **Write a story**, start each chapter with a heading such as `# The first night`.
- Search by title, author or format. The sort button also opens **Export library** and **Restore library**. Restore adds copies and accepts older Seven Winds story backups.
- Books and progress live in IndexedDB. Preferences live in local storage. Browser profiles, file locations and domains can use separate storage. Export a backup before moving the reader, switching browsers or clearing browser data. Private windows and limited device storage can cause data loss. Backups include document contents and are unencrypted.

## Reader

Click either side, drag a page or use the arrow keys. Book mode shows two pages when space allows and one on narrow screens. Scroll mode allows continuous reading. Select the page counter to jump. Press B to bookmark, Home or End to navigate, and Escape to leave the reader. Use the list button for chapters and bookmarks.

**Aa** changes type size and paper color. **Original PDF** preserves the document layout. Zoom above 100% for a pannable single page, then return to 100% for page turns. **Text view** extracts selectable PDF text and repaginates it. Scanned documents require zoom. There is no OCR. Columns, diagrams and complex layouts may lose their original order during extraction. EPUB and Markdown are presented as reading text with chapter navigation.

**Comfort** includes motion, star and aurora effects, Atkinson Hyperlegible, spacing, contrast, interface size, a scroll reading guide, tap effects and a screen wake lock. Browser permissions, a secure context, visibility and battery settings can limit wake lock or fullscreen. Reduce motion overrides animated effects.

## Browser tests

After building, install the Python test dependencies in a virtual environment and run the smoke test.

```sh
python -m pip install playwright reportlab
python -m playwright install chromium
python test_reader.py
```

The test uses a temporary browser profile and generated documents. Set CHROMIUM to a local Chromium executable if needed. Third-party licenses are included in the generated HTML.

## Android app

Download `Novelume.apk` from [Releases](https://github.com/dokja-5149/web-novel-reader/releases) after a successful Android workflow. The APK bundles the offline reader and uses native window insets for system bars and display cutouts. Browser and Android libraries are separate; use Export library and Restore library to transfer books. Back up before replacing a debug APK, since build signing keys may differ.
