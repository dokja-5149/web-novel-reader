// One encrypted object per library. Require conditional writes to protect concurrent edits.
async function vaultKey(passphrase, salt) {
  const root = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(passphrase),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations: 600000 },
    root,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}
async function seal(data, password) {
  const salt = crypto.getRandomValues(new Uint8Array(16)),
    iv = crypto.getRandomValues(new Uint8Array(12));
  const bytes = new TextEncoder().encode(JSON.stringify(data));
  return new Blob(
    [
      salt,
      iv,
      await crypto.subtle.encrypt(
        { name: "AES-GCM", iv },
        await vaultKey(password, salt),
        bytes,
      ),
    ],
    { type: "application/octet-stream" },
  );
}
async function unseal(buffer, password) {
  const key = await vaultKey(password, buffer.slice(0, 16));
  const bytes = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: buffer.slice(16, 28) },
    key,
    buffer.slice(28),
  );
  return JSON.parse(new TextDecoder().decode(bytes));
}
function syncDialog() {
  popup(
    '<h2>Encrypted sync</h2><p>Optional. Requires a private HTTPS file endpoint with conditional writes. Export a backup first. Sync shares all books and reading records. Deletions remain local. Choose between differing copies per book.</p><form id="remote"><label>Private file URL<input name="url" type="url" required></label><label>Bearer token<input name="token" type="password" autocomplete="off" required></label><label>Encryption passphrase (16+ characters)<input name="password" type="password" autocomplete="new-password" minlength="16" required></label><button>Review and sync</button><p role="status" id="syncStatus"></p></form>',
  );
  $("#remote").onsubmit = async (e) => {
    e.preventDefault();
    const form = e.target,
      status = $("#syncStatus"),
      btn = form.querySelector("button");
    const { url, token, password } = Object.fromEntries(new FormData(form));
    btn.disabled = true;
    try {
      const address = new URL(url);
      if (address.protocol !== "https:" || address.username || address.password)
        throw Error("Use HTTPS without embedded credentials.");
      const headers = { Authorization: "Bearer " + token };
      const request = (options) =>
        fetch(address, {
          redirect: "error",
          credentials: "omit",
          cache: "no-store",
          referrerPolicy: "no-referrer",
          ...options,
        });
      status.textContent = "Checking remote version…";
      const res = await request({ headers });
      const tag = res.headers.get("ETag");
      if (res.status !== 404 && (!res.ok || !tag || tag.startsWith("W/")))
        throw Error("Server must allow access and expose a strong ETag.");
      const local = await snapshot();
      const remote = res.ok
        ? await unseal(await res.arrayBuffer(), password)
        : { novelume: 1, entries: [] };
      if (remote.novelume !== 1 || !Array.isArray(remote.entries))
        throw Error("Unknown remote format");
      const additions = [];
      if (Array.isArray(remote.libraries))
        local.libraries = roomList(
          [...local.libraries, ...remote.libraries],
          [],
        );
      for (const other of remote.entries) {
        const i = local.entries.findIndex(
          (b) => b.meta.id === other.meta.id || b.file === other.file,
        );
        if (i < 0) {
          local.entries.push(other);
          additions.push(other);
          continue;
        }
        const mine = local.entries[i];
        if (JSON.stringify(mine) === JSON.stringify(other)) continue;
        if (
          confirm(
            "Use remote copy of " +
              other.meta.title +
              " (" +
              other.meta.percent +
              "%) in place of local (" +
              mine.meta.percent +
              "%)? This replaces notes and progress. Cancel keeps the local copy for both devices.",
          )
        ) {
          other.meta.id = mine.meta.id;
          local.entries[i] = other;
          additions.push(other);
        }
      }
      if (remote.preferences && confirm("Use remote reading settings?"))
        local.preferences = remote.preferences;
      if (
        !panel.open ||
        !form.isConnected ||
        !confirm(
          "Upload " +
            local.entries.length +
            " encrypted books and all reading records to " +
            address.origin +
            " and apply your choices?",
        )
      ) {
        status.textContent = "Cancelled";
        return;
      }
      status.textContent = "Encrypting and transferring…";
      headers[res.ok ? "If-Match" : "If-None-Match"] = res.ok ? tag : "*";
      const result = await request({
        headers,
        method: "PUT",
        body: await seal(local, password),
      });
      if (!result.ok)
        throw Error(
          result.status === 412
            ? "Another device changed this library. Retry sync."
            : "Upload failed. Check the endpoint.",
        );
      await restore(
        new Blob([JSON.stringify({ ...local, entries: additions })]),
        true,
      );
      status.textContent = "Synced " + local.entries.length + " books.";
    } catch (err) {
      status.textContent = "Sync failed. " + err.message;
    } finally {
      btn.disabled = false;
    }
  };
}
panel.addEventListener("close", () => {
  if ($("#remote")) $("#remote").reset();
});
