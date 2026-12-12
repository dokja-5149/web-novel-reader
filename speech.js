let speechRun = 0,
  speaking = false,
  voiceNames = [],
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
async function narration() {
  voiceNames = native
    ? (await native.voices()).names
    : speechSynthesis.getVoices().map((v) => v.name);
  if (!native) voiceNames.unshift("System default");
  if (!voiceNames.length)
    return notify("Install an offline speech voice first.");
  if (!voiceNames.includes(prefs.voice)) prefs.voice = voiceNames[0];
  popup(
    "<h2>Read aloud</h2>" +
      field("voice", "Voice", voiceNames) +
      field("rate", "Speed", 'min="0.5" max="2" step="0.1"') +
      field("follow", "Highlight sentence in text view") +
      '<p>Pause and resume at sentence boundaries. Browser voices may use online services.</p><div class="row"><button id="play">Read here</button><button id="pause">' +
      (speaking ? "Pause" : "Resume") +
      '</button><button id="rewind">Previous</button><button id="forward">Next</button><button id="silence">Stop</button></div>',
  );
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
