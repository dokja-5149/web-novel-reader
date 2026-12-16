# Novelume

A personal browser bookshelf for PDF, DRM-free EPUB, plain text and Markdown. Start with an empty shelf and import documents, or write a story with your own cover. No account or server is required.

## Start reading

Use Node.js 20 or newer to build the self-contained reader.

```sh
npm ci
npm run build
```

Open **dist/Novelume.html** in a modern browser. It includes the fonts, PDF.js worker and EPUB decompression code, so it can run offline. To preview the source locally with Python 3, run this command from the repository root and open **http://localhost:8000**:

```sh
python -m http.server 8000
```

The source preview loads pinned dependencies from jsDelivr. To serve the self-contained version at the same address, stop the source server and run `python -m http.server 8000 --directory dist`, then open **http://localhost:8000/Novelume.html**.

## Library

- Choose **Add book** or drop multiple files onto the shelf. Choose **Sort → Select books**, tap one book, then open **Details** to change its title, author or image, edit a story, download the original or delete a book.
- In **Write a story**, start each chapter with a heading such as `# The first night`.
- Search by title, author or format. Open Sort → Backup & sync for **Export library** and **Restore library**. Restore adds copies and accepts older Seven Winds story backups.
- Books and progress live in IndexedDB. Preferences live in local storage. Browser profiles, file locations and domains can use separate storage. Export a backup before moving the reader, switching browsers or clearing browser data. Private windows and limited device storage can cause data loss. Backups include document contents and are unencrypted.

## Reader

New shelf, selection, drawer, bookmark and reader transitions respect **Comfort → Reduce motion**, battery saver and the device’s reduced motion preference.

Click either side, drag a page or use the arrow keys. Book mode shows two pages when space allows and one on narrow screens. Scroll mode allows continuous reading. Select the page counter to jump. Press B to bookmark, Home or End to navigate, and Escape to leave the reader. Use the list button for chapters and bookmarks. The Chapters tab shows page numbers and your current chapter. Tap the current chapter to resume without losing your place. Previously visited chapters keep their own positions. Use the page counter to jump to the beginning. In Bookmarks, choose Name bookmark to label the current location.

Read aloud, Find, Journal and Select text are shortcuts above the tabs. Select text requires a reflowable page. Read aloud groups installed voices by language. Choose Language first, then Voice if there are several regions or speakers. Android lists offline voices only.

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

## Libraries and bookshelves

Open **Sort → Library** next to the search field to choose **Web Novels**, **Light Novels**, or your own library. All libraries shows everything. Older books start under My Books. When importing, confirm a destination or choose New library. Choose by file lets you split a batch among libraries. Cancelling the picker imports nothing. A story has its own Library field. Each book belongs to one library at a time. Collections and tags remain independent.

- **Libraries** creates or renames a library. Check multiple libraries, choose Manage selected and pick a destination. Move books only keeps the empty libraries. Delete libraries removes their names and moves the books to the destination, which defaults to My Books.
- **Spine Shelf** shows vertical titles on wooden shelves. Auto fits up to ten books per row. Choose 4, 6, 8 or 10 for fixed density. Tap a spine to read. For the full title and editing tools use Sort → Select books → select one spine → Details. Switch back to Classic Grid anytime.
- Hold a book for half a second in any view to select it. Choose **Rename**, enter the new title and press **Save name** or Enter. With one book selected, **Edit** opens all book fields. Multiple selections keep the bulk editor. **Sort → Select books** opens the same tools. Select all applies to visible matches. On PC use Shift-click for a range, Ctrl+A for visible books and Escape to cancel. Narrowing search drops hidden selections. Changing library clears the selection.
- **Move** sends checked books to an existing or new library. When several books are selected, **Edit** changes status, favourites, pins and collection together. **Delete** lists the affected books and requires a permanent deletion confirmation. Export first.
- Backups include all libraries, even empty ones. Restoring merges library names and adds copies of books. Encrypted sync still merges names and does not propagate deletions.

## Novelume 2.2.2

**Back up before installing.** In the library, open Sort → Backup & sync → Export library (in 2.1.0, Sort → Export library). Keep the unencrypted JSON in a safe location outside the app. Confirm its size and restore it into a separate browser profile to check a book and bookmark. If an old Android build cannot export, keep that installation and its data. Clearing data or uninstalling can erase the only copy.

Download the two files from [the latest private release](https://github.com/dokja-5149/web-novel-reader/releases/latest) while signed in to an authorized GitHub account.

- PC users can open `Novelume.html` locally. Retain the same browser profile and file path when updating. A different origin may show an empty library. Use Add book → Restore library to import a backup once. Restoring creates copies.
- Android users can open `Novelume.apk` from Downloads. Keep the existing app if Android rejects an update. Debug signing identities can vary across builds. Only consider replacing an incompatible installation after testing a complete external backup. Import the JSON from Add book after a clean install.
- The Android package remains `io.github.dokja5149.novelume`. Version code is 8. Future maintainers can set the Actions secret `NOVELUME_DEBUG_KEYSTORE_BASE64` to a private base64 copy of the original Android debug keystore using the standard debug alias and passwords. A new key cannot recover another signing identity. This is a debug distribution, not a Play Store release.

### Where to find features

| Location | Actions |
| --- | --- |
| Library sort menu | Switch between Classic Grid, Realistic Bookshelf, Compact List and Spine Shelf. Filter by status, collection or folder. View history or constellation. |
| Edit book → Organize & describe | Change status, tags, folder, collection, series, favourites and pinning. Mark Completed to add a star. Set its symbol and constellation here. |
| Reader chapter list | Search, name bookmarks, add chapter headings, open a journal, select text, look up a word or read aloud. Use Text view for fixed PDF annotations. |
| Aa | Choose paper or resize text. Original PDF supports zoom and margin preview. Detect calculates insets from the current page. Apply to book repeats the same percentages across pages. |
| Comfort → Reading settings | Set a book override, typography, page animation, focus visibility, ambient effects, audio and platform controls. Auto-scroll needs Scroll mode and a positive speed. |
| Reading history | Enable private activity measurement, inspect calendar ranges and clear session records. Stats are off by default. |

Desktop uses arrow keys or A/D, B for bookmarks and F for fullscreen. Remap the letters in Reading settings. F11 belongs to the browser. Ctrl-wheel zooms a fixed PDF. On Android use two fingers to zoom and enable haptics or volume navigation in settings. Tap the centre of a paged spread to hide or restore controls. Back returns to the previous reader tool or closes the dialog, ends selection, exits immersion, then returns to the shelf.

### Optional encrypted transfers

No server is configured. Ordinary reading works locally. Encrypted sync requires a private HTTPS file endpoint supporting bearer authentication, GET and PUT, 404 for an absent object, strong ETags, If-Match and If-None-Match with 412 on conflict. Allow CORS for trusted reader origins, the Authorization and conditional headers, and expose ETag. Use a trusted HTTPS origin for web sync when local file origins are blocked. Never embed secrets in this project.

Open the library sort menu → Backup & sync → Encrypted sync. Enter the file URL, token and a unique passphrase of at least 16 characters, kept securely on both devices. These inputs are not saved by the app. Confirm individual book choices and authorize the upload. A selected copy replaces the entire other record including annotations. Back up both libraries first. Both devices must run sync after offline edits. A rejected conditional write requires another review. Deletions do not propagate. Lost passphrases cannot be recovered.

### Verification

After building and installing the browser test dependencies, run each suite.

```sh
python test_reader.py
python test_upgrade.py
python test_touch.py
python test_storage.py
python test_libraries.py
python test_navigation.py
python test_workflows.py
python test_hold.py
python test_motion.py
python test_turns.py
```

The touch suite uses a JavaScript bridge double. The storage suite replaces the network transport. Neither validates real devices or a live sync provider. See [change history and limits](CHANGELOG.md).
