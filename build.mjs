import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
const read = (name) => readFileSync(name, "utf8");
const encoded = (path) =>
  readFileSync("node_modules/" + path).toString("base64");
const deps = [
  "fflate",
  "pdfjs-dist",
  "@fontsource/lora",
  "@fontsource/cormorant-garamond",
  "@fontsource/atkinson-hyperlegible",
];
const licenses = deps
  .map((d) => d + "\n" + read("node_modules/" + d + "/LICENSE"))
  .join("\n\n");
let styles = read("style.css").replace(
  /https:\/\/cdn\.jsdelivr\.net\/npm\/(@fontsource\/[^@]+)@[^/]+\/(files\/[^"]+)/g,
  (_, pkg, font) => "data:font/woff2;base64," + encoded(pkg + "/" + font),
);
let html = read("index.html").replace(
  /<link[^>]+style.css[^>]*>/,
  () => "<style>" + styles + "</style>",
);
html = html.replace(/<script src="([^"]+)"><\/script>/g, (_, path) => {
  let js = read(
    path.startsWith("https") ? "node_modules/fflate/umd/index.js" : path,
  );
  if (path === "formats.js") {
    js = js.replace(
      /"https:\/\/cdn\.jsdelivr\.net\/npm\/pdfjs-dist@[^/]+\/build\/([^"]+)"/g,
      (_, name) => 'moduleUrl("' + encoded("pdfjs-dist/build/" + name) + '")',
    );
    js =
      'function moduleUrl(base64){return URL.createObjectURL(new Blob([Uint8Array.from(atob(base64),c=>c.charCodeAt(0))],{type:"text/javascript"}))}\n' +
      js;
  }
  return "<script>" + js.replace(/<\/script/gi, "<\\/script") + "\n</script>";
});
mkdirSync("dist", { recursive: true });
writeFileSync(
  "dist/Novelume.html",
  html + "\n<!--\n" + licenses.replaceAll("-->", "-- >") + "\n-->",
);
