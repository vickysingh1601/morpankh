"use strict";
// This file is public and holds no replies. They load only after the server accepts the password.
const cfg = globalThis.WEDDING;
const $ = (selector) => document.querySelector(selector);
const login = $("#login"), page = $("main"), dialog = $("dialog"), editor = $("#editor");
const functions = cfg.sections.events ? cfg.events.map((e) => e.name) : [];
let rows = [], editing = null;

// Guest text is only ever inserted as text, never as HTML.
function el(tag, content = "", className = "") {
  const node = document.createElement(tag);
  node.className = className;
  if (Array.isArray(content)) node.append(...content);
  else node.textContent = content;
  return node;
}
async function api(body) {
  let res;
  try {
    res = await fetch("/api/admin", {
      ...(body && {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(20000),
    });
  } catch {
    throw Error("No connection. Please try again.");
  }
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && body?.action !== "login") showLogin();
  if (!res.ok) throw Object.assign(Error(data.error || "Something went wrong."), { status: res.status });
  return data;
}
function showLogin() {
  rows = [];
  if (dialog.open) dialog.close();
  $("#list").replaceChildren();
  page.hidden = true;
  login.hidden = false;
  login.elements.password.focus();
}
async function load() {
  const data = await api();
  rows = data.rows;
  login.hidden = true;
  page.hidden = false;
  $("#notice").textContent = "";
  render();
}
const when = (at) =>
  new Date(at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" });

function repeats() {
  const seen = new Map();
  const keys = (r) =>
    ["n" + r.name.toLowerCase().replace(/\s+/g, " "), "p" + r.phone.replace(/\D/g, "").slice(-10)].filter(
      (k) => k.length > 1,
    );
  for (const r of rows) for (const k of keys(r)) seen.set(k, (seen.get(k) || 0) + 1);
  return new Set(rows.filter((r) => keys(r).some((k) => seen.get(k) > 1)));
}
function render() {
  const yes = rows.filter((r) => r.attendance === "yes");
  const people = (list) => list.reduce((n, r) => n + r.guests, 0);
  $("#totals").replaceChildren(
    ...[["People coming", people(yes)], ["Replied yes", yes.length], ["Replied no", rows.length - yes.length]].map(
      ([label, n]) => el("div", [el("dt", label), el("dd", n)]),
    ),
  );
  // Includes functions that were renamed in config.js after someone had replied.
  const names = [...new Set([...functions, ...yes.flatMap((r) => r.events)])];
  $("#functions ul").replaceChildren(
    ...names.map((n) => el("li", [el("span", n), el("b", people(yes.filter((r) => r.events.includes(n))))])),
  );
  const repeated = repeats(), filter = $("#filter").value, find = $("#search").value.trim().toLowerCase();
  const shown = rows.filter(
    (r) =>
      (!filter || r.attendance === filter || (filter === "repeat" && repeated.has(r))) &&
      [r.name, r.phone, r.message].join("\n").toLowerCase().includes(find),
  );
  $("#count").textContent = rows.length ? `Showing ${shown.length} of ${rows.length} replies` : "No replies yet.";
  $("#list").replaceChildren(
    ...shown.map((r) => {
      const info = el("div", [
        el("strong", r.name),
        el("p", r.attendance === "yes" ? `Coming, ${r.guests} ${r.guests === 1 ? "person" : "people"}` : "Not coming"),
      ]);
      if (r.events.length) info.append(el("p", r.events.join(", "), "meta"));
      if (r.message) info.append(el("p", r.message));
      info.append(el("p", [r.phone, when(r.at)].filter(Boolean).join(" · "), "meta"));
      if (repeated.has(r)) info.append(el("p", "Possible repeat: same name or phone", "meta repeat"));
      const edit = el("button", "Edit");
      edit.setAttribute("aria-label", "Edit " + r.name);
      edit.onclick = () => openEditor(r);
      return el("li", [info, edit]);
    }),
  );
}
function syncEditor() {
  const no = editor.elements.attendance.value === "no";
  $("#coming").hidden = no;
  editor.elements.guests.disabled = no;
}
function openEditor(row) {
  editing = row;
  editor.reset();
  editor.querySelector("h2").textContent = row ? "Edit reply" : "Add reply";
  editor.querySelector(".error").textContent = "";
  $("#delete").hidden = !row;
  const f = editor.elements;
  f.guests.max = cfg.rsvp.maxGuests;
  f.name.value = row?.name ?? "";
  f.attendance.value = row?.attendance ?? "yes";
  f.guests.value = row?.guests || 1;
  f.phone.value = row?.phone ?? "";
  f.message.value = row?.message ?? "";
  editor.querySelectorAll("fieldset label").forEach((l) => l.remove());
  for (const name of functions) {
    const box = el("input");
    box.type = "checkbox";
    box.name = "events";
    box.value = name;
    box.checked = Boolean(row?.events.includes(name));
    editor.querySelector("fieldset").append(el("label", [box, el("span", name)]));
  }
  editor.querySelector("fieldset").hidden = !functions.length;
  syncEditor();
  dialog.showModal();
}
async function change(body) {
  const buttons = editor.querySelectorAll("button"), error = editor.querySelector(".error");
  error.textContent = "";
  buttons.forEach((b) => (b.disabled = true));
  try {
    await api(body);
    dialog.close();
    await load().catch((e) => ($("#notice").textContent = "Saved, but the list did not refresh. " + e.message));
  } catch (e) {
    error.textContent = e.message;
  } finally {
    buttons.forEach((b) => (b.disabled = false));
  }
}
editor.elements.attendance.onchange = syncEditor;
editor.onsubmit = (e) => {
  e.preventDefault();
  const fd = new FormData(editor), yes = fd.get("attendance") === "yes";
  const row = {
    name: fd.get("name"),
    attendance: fd.get("attendance"),
    guests: yes ? Number(fd.get("guests")) : 0,
    events: yes ? fd.getAll("events") : [],
    phone: fd.get("phone"),
    message: fd.get("message"),
  };
  if (yes && functions.length && !row.events.length) {
    editor.querySelector(".error").textContent = "Select at least one function.";
    return;
  }
  change(editing ? { action: "update", id: editing.id, row } : { action: "add", row });
};
$("#delete").onclick = () => {
  if (confirm(`Permanently delete the reply from ${editing.name}?`)) change({ action: "delete", id: editing.id });
};
$("#cancel").onclick = () => dialog.close();
$("#add").onclick = () => openEditor(null);
$("#search").oninput = $("#filter").onchange = render;
$("#refresh").onclick = () => load().catch((e) => ($("#notice").textContent = e.message));
$("#logout").onclick = () =>
  api({ action: "logout" }).then(showLogin, (e) => ($("#notice").textContent = e.message));
$("#csv").onclick = () => {
  // A leading quote stops spreadsheets from running a guest's text as a formula.
  const quote = (v) => '"' + (/^\s*[=+@-]/.test(v) ? "'" : "") + String(v).replaceAll('"', '""') + '"';
  const table = [
    ["Replied (India time)", "Name", "Coming", "People", "Functions", "Phone", "Message"],
    ...rows.map((r) => [when(r.at), r.name, r.attendance, r.guests, r.events.join(", "), r.phone, r.message]),
  ];
  const link = el("a");
  link.href = URL.createObjectURL(
    new Blob(["\uFEFF" + table.map((r) => r.map(quote).join(",")).join("\r\n")], { type: "text/csv" }),
  );
  link.download = "guest-replies.csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
};
login.onsubmit = async (e) => {
  e.preventDefault();
  const button = login.querySelector("button"), error = login.querySelector(".error");
  error.textContent = "";
  button.disabled = true;
  try {
    await api({ action: "login", password: login.elements.password.value });
    login.reset();
    await load();
  } catch (err) {
    error.textContent = err.message;
  } finally {
    button.disabled = false;
  }
};
load().catch((e) => {
  showLogin();
  if (e.status !== 401) login.querySelector(".error").textContent = e.message;
});
