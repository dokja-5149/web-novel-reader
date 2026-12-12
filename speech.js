let speechRun = 0,
  speaking = false,
  lines = [],
  line = 0,
  narratedPage = -1;
function stopVoice(reset = true) {
  speechRun++;
  speaking = false;
  native ? native.silence() : window.speechSynthesis?.cancel();
  if (reset) {
    lines = [];
    line = 0;
    narratedPage = -1;
  }
  spokenRange = null;
  paintRanges();
}
async function say(n, i = 0) {
  stopVoice(false);
  if (!current || n < 0 || n >= total()) return;
  const run = speechRun;
  const text = original()
    ? await extractPage(doc, n)
    : sourceText.slice(starts[n], starts[n + 1]);
  if (run !== speechRun) return;
  lines = [
    ...text.matchAll(/[^.!?。！？\n]{1,800}[.!?。！？]*|[.!?。！？]+/gu),
  ].filter((m) => m[0].trim());
  if (!lines.length) {
    notify("No selectable text on this page.");
    return;
  }
  line = i < 0 ? lines.length - 1 : Math.min(lines.length - 1, i);
  narratedPage = n;
  if (n < index || n >= index + columns) go(n);
  const sentence = lines[line];
  if (!original() && prefs.follow) {
    const start = starts[n] + sentence.index;
    spokenRange = { start, end: start + sentence[0].length, color: "Spoken" };
    paintRanges();
  }
  speaking = true;
  if (native) {
    try {
      await native.read({
        voice: prefs.voice,
        rate: prefs.rate,
        text: sentence[0],
        id: String(run),
      });
    } catch (err) {
      finishedVoice(run, true);
      notify(err.message);
    }
  } else {
    const u = new SpeechSynthesisUtterance(sentence[0]);
    u.rate = prefs.rate;
    u.voice =
      speechSynthesis.getVoices().find((v) => v.name === prefs.voice) || null;
    u.onend = () => finishedVoice(run, false);
    u.onerror = () => finishedVoice(run, true);
    speechSynthesis.speak(u);
  }
}
function finishedVoice(id, error) {
  if (+id !== speechRun || !speaking) return;
  if (error) {
    stopVoice();
    notify("Speech unavailable. Check your installed voices.");
    return;
  }
  skipSentence(1);
}
function skipSentence(direction) {
  if (narratedPage < 0) return say(index);
  const next = line + direction;
  if (next < 0)
    return say(Math.max(0, narratedPage - 1), narratedPage ? -1 : 0);
  if (next >= lines.length) return say(narratedPage + 1);
  say(narratedPage, next);
}
native?.addListener("finished", (e) => finishedVoice(e.id, e.error));
function voiceLocale(tag) {
  try {
    const locale = new Intl.Locale(tag.replaceAll("_", "-"));
    const name = (type, code) =>
      code &&
      new Intl.DisplayNames(["en"], { type, fallback: "none" }).of(code);
    return {
      language: name("language", locale.language) || "Other",
      region: name("region", locale.region) || "",
    };
  } catch {
    const code = String(tag).split(/[-_]/)[0].toLowerCase();
    return {
      language:
        {
          en: "English",
          hi: "Hindi",
          de: "German",
          fr: "French",
          es: "Spanish",
          ja: "Japanese",
          zh: "Chinese",
          ko: "Korean",
          it: "Italian",
          bn: "Bengali",
          ta: "Tamil",
          te: "Telugu",
        }[code] || "Other",
      region: "",
    };
  }
}
function bindVoices(voices) {
  const language = $("#voiceLanguage"),
    variant = $("#voiceVariant");
  const groups = new Map();
  for (const voice of voices) {
    const { language, region } = voiceLocale(voice.lang);
    if (!groups.has(language)) groups.set(language, []);
    groups.get(language).push({ id: voice.name, region });
  }
  const names = [...groups.keys()].sort((a, b) => a.localeCompare(b));
  if (!native) {
    names.unshift("System default");
    groups.set("System default", [{ id: "System default", region: "" }]);
  }
  language.replaceChildren(...names.map((name) => new Option(name, name)));
  const currentLanguage = names.find((name) =>
    groups.get(name).some((v) => v.id === prefs.voice),
  );
  language.value =
    currentLanguage ||
    names.find((name) => name === voiceLocale(navigator.language).language) ||
    names[0];
  function showVariants() {
    const list = groups.get(language.value);
    list.sort(
      (a, b) => a.region.localeCompare(b.region) || a.id.localeCompare(b.id),
    );
    const totals = new Map(),
      seen = new Map();
    for (const { region } of list)
      totals.set(region, (totals.get(region) || 0) + 1);
    variant.replaceChildren(
      ...list.map(({ id, region }) => {
        const number = (seen.get(region) || 0) + 1;
        seen.set(region, number);
        const label =
          region && totals.get(region) === 1
            ? region
            : (region ? region + " · " : "") + "Voice " + number;
        return new Option(label, id, false, id === prefs.voice);
      }),
    );
    variant.parentElement.hidden = list.length < 2;
    prefs.voice = variant.value;
  }
  language.onchange = () => {
    showVariants();
    savePrefs();
  };
  variant.onchange = () => {
    prefs.voice = variant.value;
    savePrefs();
  };
  showVariants();
}
async function narration() {
  const origin = $("#narrate");
  const voices = native
    ? (await native.voices()).voices
    : speechSynthesis.getVoices();
  if (!origin?.isConnected || !panel.open) return;
  if (native && !voices.length)
    return notify("Install an offline speech voice first.");
  popup(
    "<h2>Read aloud</h2>" +
      '<label class="choice">Language<select id="voiceLanguage"></select></label><label class="choice">Voice<select id="voiceVariant"></select></label>' +
      field("rate", "Speed", 'min="0.5" max="2" step="0.1"') +
      field("follow", "Highlight sentence in text view") +
      '<div class="playback"><button class="primary" id="play">' +
      icon("play") +
      "Read from here</button>" +
      (narratedPage >= 0
        ? '<button id="pause">' +
          icon(speaking ? "pause" : "play") +
          (speaking ? "Pause" : "Resume") +
          "</button>"
        : "") +
      '</div><div class="transport"><button id="rewind" title="Previous sentence">' +
      icon("back") +
      'Previous</button><button id="silence">' +
      icon("stop") +
      'Stop</button><button id="forward" title="Next sentence">Next' +
      icon("next") +
      "</button></div>" +
      "<small>Pause and resume at sentence boundaries." +
      (native ? "" : " Browser voices may use online services.") +
      "</small>",
    "voiceMenu",
    () => contents(),
  );
  bindVoices(voices);
  if (!native) {
    const control = $("#voiceLanguage");
    const refresh = () => {
      if (control.isConnected && panel.open)
        bindVoices(speechSynthesis.getVoices());
    };
    speechSynthesis.addEventListener?.("voiceschanged", refresh);
    panel.addEventListener(
      "close",
      () => speechSynthesis.removeEventListener?.("voiceschanged", refresh),
      { once: true },
    );
  }
  for (const el of all("[data-pref]"))
    el.onchange = () => {
      prefs[el.dataset.pref] =
        el.type === "checkbox"
          ? el.checked
          : el.type === "number"
            ? Math.max(0.5, Math.min(2, +el.value))
            : el.value;
      savePrefs();
    };
  $("#play").onclick = () => {
    panel.close();
    say(index);
  };
  if ($("#pause"))
    $("#pause").onclick = () => {
      panel.close();
      if (speaking) stopVoice(false);
      else say(narratedPage < 0 ? index : narratedPage, line);
    };
  $("#rewind").onclick = () => {
    panel.close();
    skipSentence(-1);
  };
  $("#forward").onclick = () => {
    panel.close();
    skipSentence(1);
  };
  $("#silence").onclick = () => {
    stopVoice();
    panel.close();
  };
}
