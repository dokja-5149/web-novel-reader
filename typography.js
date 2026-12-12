const readingKeys = [
  "zoom",
  "theme",
  "mode",
  "layout",
  "singlePage",
  "size",
  "face",
  "leading",
  "letter",
  "word",
  "paragraph",
  "margin",
  "align",
  "paperColor",
  "inkColor",
  "darkPDF",
  "speed",
  "transition",
];
let sharedSettings;
function useBookSettings(book) {
  if (!book.options) return;
  sharedSettings = { ...prefs };
  for (const k of readingKeys)
    if (acceptableSetting(k, book.options[k])) prefs[k] = book.options[k];
}
function releaseSettings() {
  if (!sharedSettings) return;
  for (const key of readingKeys) prefs[key] = sharedSettings[key];
  sharedSettings = null;
}
function globalSettings() {
  const out = { ...prefs };
  if (sharedSettings && current) {
    current.options = {};
    for (const k of readingKeys) {
      current.options[k] = prefs[k];
      out[k] = sharedSettings[k];
    }
    saveMeta(current);
  }
  return out;
}
function typography() {
  return (
    (current
      ? '<label class="choice">Use separate settings for this book<input id="perBook" type="checkbox" ' +
        (sharedSettings ? "checked" : "") +
        "></label>"
      : "") +
    (original()
      ? "<p>Switch to Text view for typography.</p>"
      : "<h4>Typography</h4>" +
        field("face", "Font", [
          "Reader",
          "Clear",
          "Georgia",
          "sans-serif",
          "monospace",
          ...(uploadedFont ? ["Personal"] : []),
        ]) +
        '<label>Import font<input id="font" type="file" accept=".ttf,.woff,.woff2,.otf"></label>' +
        field("leading", "Line height", 'min="1" max="2.5" step="0.05"') +
        field("letter", "Letter spacing (px)", 'min="0" max="6" step="0.2"') +
        field("word", "Word spacing (px)", 'min="0" max="14"') +
        field("paragraph", "Paragraph gap (px)", 'min="0" max="40"') +
        field("margin", "Side margins (%)", 'min="2" max="22" step="0.1"') +
        field("align", "Alignment", ["start", "justify", "center", "end"]) +
        field("paperColor", "Custom paper", "color") +
        field("inkColor", "Custom ink", "color"))
  );
}
let uploadedFont;
async function installFont(file) {
  if (!file) return;
  const face = await new FontFace("Personal", await file.arrayBuffer()).load();
  if (uploadedFont) document.fonts.delete(uploadedFont);
  document.fonts.add(face);
  uploadedFont = face;
}
function bindTypography() {
  if ($("#perBook"))
    $("#perBook").onchange = (e) => {
      if (e.target.checked) sharedSettings = { ...prefs };
      else {
        releaseSettings();
        delete current.options;
        saveMeta(current);
      }
      applyComfort();
      layout();
      advanced();
    };
  if ($("#font"))
    $("#font").onchange = async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      await installFont(file);
      await transaction(["files"], (s) => s.put(file, "personal-font"));
      prefs.face = "Personal";
      applyComfort();
      layout();
      advanced();
    };
}
function styleText() {
  const css = document.body.style;
  for (const [key, value] of Object.entries({
    face: prefs.face,
    leading: prefs.leading,
    letter: prefs.letter + "px",
    word: prefs.word + "px",
    paragraph: prefs.paragraph + "px",
    margin: prefs.margin / 100,
    align: prefs.align,
    paperColor: prefs.paperColor,
    inkColor: prefs.inkColor,
  }))
    css.setProperty("--" + key, value);
}
function fillText(node, text) {
  if (!prefs.paragraph) {
    node.textContent = text;
    return;
  }
  node.replaceChildren();
  for (const part of text.split(/(?<=\n)(?=[^\n])/)) {
    const span = document.createElement("span");
    span.textContent = part;
    node.append(span);
  }
}
getFile("personal-font")
  .then(installFont)
  .then(() => {
    if (current && uploadedFont) queueLayout();
  });
