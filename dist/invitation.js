"use strict";
const cfg = globalThis.WEDDING;
const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];
const q = new URLSearchParams(location.search);
const text = (str) =>
  String(str ?? "").replace(
    /[&<>"']/g,
    (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch],
  );
const queryName = (key) => (q.get(key)?.trim() || cfg[key]).slice(0, 48);
const groom = queryName("groom"),
  bride = queryName("bride"),
  guest = queryName("guest");
const couple = groom + " & " + bride;
const art = cfg.artwork,
  section = cfg.sections,
  labels = cfg.labels;
const theme = document.documentElement.style;
const motionOff = !cfg.motion.enabled || matchMedia("(prefers-reduced-motion: reduce)").matches;
document.documentElement.classList.toggle("still", motionOff);
document.title = couple + " | " + cfg.cover.title;
for (const [key, value] of Object.entries(cfg.theme)) {
  if (key === "sky") value.forEach((c, i) => theme.setProperty("--sky" + i, c));
  else theme.setProperty("--" + key, key === "columnWidth" ? value + "px" : value);
}
theme.setProperty("--rate", 1 / Math.max(0.1, cfg.motion.coverSpeed));
theme.setProperty("--step", cfg.motion.letterDelayMs + "ms");
theme.setProperty("--scale", Math.min(1, 10 / Math.max(groom.length, bride.length)));
const dateFmt = (iso, options = { weekday: "long", day: "numeric", month: "long", year: "numeric" }) =>
  new Date(iso + "T12:00:00Z").toLocaleDateString("en-GB", { ...options, timeZone: "UTC" });
function timeFmt(time) {
  if (!time) return "";
  const [h, m] = time.split(":");
  return `${+h % 12 || 12}:${m} ${h >= 12 ? "PM" : "AM"}`;
}
const dateTitle = dateFmt(cfg.date);
const join = (...parts) => parts.filter(Boolean).map(text).join(" · ");
const img = (file, cl = "", alt = "", lazy = true) =>
  `<img class="${cl}" src="${text(file)}" alt="${text(alt)}" ${lazy ? 'loading="lazy"' : 'fetchpriority="high"'} draggable="false">`;

function names(heading = false) {
  const tag = heading ? "h1" : "div";
  let i = 0;
  const parts = [groom, cfg.join, bride].map(
    (name, index) =>
      `<span aria-hidden="true" class="${index === 1 ? "join" : "person"}">${Array.from(
        name,
        (letter) => `<i style="--i:${i++}">${letter === " " ? "&nbsp;" : text(letter)}</i>`,
      ).join("")}</span>`,
  );
  return `<${tag} class="names" aria-label="${text([groom, cfg.join, bride].join(" "))}">${parts.join("")}</${tag}>`;
}
const divider = `<div class="divider" aria-hidden="true"><span>${img(art.feather)}</span></div>`;
const heading = (
  key,
  rule = true,
) => `<header class="appear"><p class="script">${text(cfg.headings[key][0])}</p>
  <h2>${text(cfg.headings[key][1])}</h2>${rule ? divider : ""}</header>`;
const cover = cfg.cover;
$("#cover").innerHTML = `<div class="stage">
  <div class="letterhead">
    <p class="invocation" lang="hi">${text(cover.invocation)}</p>
    ${guest ? `<p class="guest">${text(guest)}</p>` : ""}
    ${names(true)}
    <p class="when">${join(dateTitle, cfg.city)}</p>
  </div>
  <div class="hands" aria-hidden="true">
    <div class="hand left">${img(art.leftHand, "", "", false)}</div>
    <div class="hand right">${img(art.rightHand, "", "", false)}</div>
    <div class="spark">${Array.from({ length: 8 }, (_, i) => `<b style="--angle:${i * 45 + 22}deg"></b>`).join("")}</div>
    <div class="bloom"></div>
  </div>
  ${img(art.feather, "plume", "", false)}${img(art.feather, "plume small", "", false)}
  <div class="entry"><button type="button" id="open"><span aria-hidden="true">✦</span>${text(cover.open)}<span aria-hidden="true">✦</span></button>
    <p>${text(cover.hint)}</p></div>
</div>`;

const intro = cfg.invitation;
const venueCards = cfg.venueCards ?? [{ key: cfg.mainVenue }];
function renderVenue({ key, label, city }) {
  const place = cfg.venues[key];
  if (!place) return "";
  const event = cfg.events.find(e => e.venue === key);
  const day = event?.date === "wedding" ? cfg.date : event?.date;
  const date = day && dateFmt(day, { day: "numeric", month: "long", year: "numeric" });
  return `<article class="glass venue appear">
    ${place.image ? img(place.image) : ""}
    ${label ? `<h3 class="caps">${text(label)}</h3>` : ""}
    <p class="venue-name">${text(place.name)}</p>
    <p>${text(place.address)}</p>
    <p class="venue-date">${join(city, date)}</p>
    ${directions(place, labels.map, [label, city].filter(Boolean).join(" · "))}
  </article>`;
}
function relative({ relation, names }) {
  return `<p class="caps">${text(relation)}</p>
    <strong>${text(names)}</strong>`;
}
function directions(place, label, context = "") {
  if (!place || place.directions === false) return "";
  const url =
    place.map ||
    "https://www.google.com/maps/search/?api=1&query=" +
      encodeURIComponent([place.name, place.address].filter(Boolean).join(", "));
  const aria = context ? ` aria-label="${text(label)} — ${text(context)}"` : "";
  return `<a class="outline"${aria} target="_blank" rel="noopener noreferrer" href="${text(url)}">${text(label)}</a>`;
}
function eventCard(e) {
  const place = cfg.venues[e.venue];
  const time = timeFmt(e.time === "wedding" ? cfg.time : e.time);
  return `<article class="event appear">
    ${e.art ? `<div class="medal">${img(e.art, "", e.alt || "")}</div>` : ""}
    <div class="glass">
      <p class="when">${join(dateFmt(e.date === "wedding" ? cfg.date : e.date), time + (time && e.onwards ? " " + labels.onwards : ""))}</p>
      <h3>${text(e.name)}</h3>
      ${place ? `<p>${text(place.name)}, ${text(place.address)}</p>` : ""}
      ${e.note ? `<p class="note">${text(e.note)}</p>` : ""}
      ${e.attire?.length ? `<p class="caps">${text(labels.attire)}</p>${e.attire.map((a) => `<span class="dress"><b style="--tone:${text(a.color)}">${text(a.label)}:</b> ${text(a.name)}</span>`).join("")}` : ""}
      ${directions(place, labels.directions)}
    </div>
  </article>`;
}
const heartDates = [{ day: "numeric" }, { month: "short" }, { year: "numeric" }].map((opt) =>
  dateFmt(cfg.date, opt),
);
const heart = (d, i) =>
  `<button type="button" class="heart" aria-label="${text(labels.reveal)} ${i + 1}"><span>${text(d)}</span><canvas width="360" height="324"></canvas></button>`;
const r = cfg.rsvp;
function renderRSVP() {
  const field = (label, control) => `<label class="field"><span>${text(label)}</span>${control}</label>`;
  const option = (name, val, label, attrs = "") =>
    `<label><input type="${name === "attendance" ? "radio" : "checkbox"}" name="${name}" value="${text(val)}" ${attrs}><span>${text(label)}</span></label>`;
  return `<section id="rsvp"><div class="glass appear">
    <p class="script">${text(r.script)}</p><p class="caps">${text(r.kicker)}</p>
    <h2>${text(r.heading)}</h2><p>${text(r.subtitle)}</p>
    <form>
      ${field(r.name, `<input name="name" autocomplete="name" required pattern=".*\\S.*" maxlength="110" value="${text(guest)}">`)}
      <fieldset class="field"><legend>${text(r.attendance)}</legend><div class="options">
        ${option("attendance", "yes", r.yes, "required")}${option("attendance", "no", r.no, "required")}
      </div></fieldset>
      <div id="attending" hidden>
        ${
          section.events && cfg.events.length
            ? `<fieldset class="field"><legend>${text(r.functions)}</legend><div class="options">
          ${cfg.events.map((e) => option("events", e.name, e.name, "checked")).join("")}
        </div></fieldset>`
            : ""
        }
        ${field(r.count, `<input name="guests" type="number" value="1" min="1" max="${r.maxGuests}" required>`)}
      </div>
      ${field(r.phone, '<input name="phone" type="tel" autocomplete="tel" maxlength="32">')}
      ${field(r.message, '<textarea name="message" maxlength="900" rows="3"></textarea>')}
      <button class="gold" type="submit">${text(r.send)}</button>
    </form>
    <p id="response" role="status"></p><div id="actions"></div>
  </div></section>`;
}
const parts = {
  hero: `<section id="hero">
    <div class="announcement">
      <p class="invocation" lang="hi">${text(cover.blessing)}</p><p class="caps">${text(cover.title)}</p>
      ${names(true)}
      <p class="date">${text(dateTitle)}</p>
      ${cfg.time ? `<p class="time">${timeFmt(cfg.time)}</p>` : ""}
      ${cfg.city ? `<span class="city">${text(cfg.city)}</span>` : ""}
    </div>
    <div class="river">${img(art.river, "", "", false)}${Array.from({ length: 17 }, (_, i) => `<i style="left:${7 + ((i * 17) % 86)}%;top:${35 + ((i * 31) % 52)}%;animation-delay:-${i * 1.1}s"></i>`).join("")}</div>
  </section>`,
  blessing: `<section><div class="glass blessings appear">
    <p class="prayer">${text(intro.prayer)}</p><p class="script">${text(intro.greeting)}</p>
    <strong>${text(intro.hosts)}</strong><p>${text(intro.request)}</p>
    <h3>${text(groom)}</h3><p class="kin">${text(intro.groomLine)}</p>
    <p class="script">${text(cfg.join)}</p><h3>${text(bride)}</h3>
    <p class="kin">${text(intro.brideLine)}</p><p>${text(intro.closing)}</p>
  </div></section>`,
  couple: `<section>${heading("couple")}<div class="portrait appear"><div>${img(art.couple, "", couple)}</div>${img(art.frame)}</div><div class="appear">${names()}</div></section>`,
  saveDate: `<section>${heading("saveDate")}<div class="appear"><div class="hearts">${heartDates.map(heart).join("")}</div>
    <p class="hint" aria-live="polite">${text(cfg.countdown.hint)}</p>
    <div class="meet" hidden><p class="script until">${text(cfg.countdown.label)}</p><div id="timer" role="timer">${cfg.countdown.units.map((u) => `<div><strong>00</strong>${text(u)}</div>`).join("")}</div></div>
  </div></section>`,
  families: `<section>${heading("families")}<div class="glass family appear">${cfg.families.map(relative).join("")}</div></section>`,
  events: `<section>${heading("events")}${cfg.events.map(eventCard).join("")}</section>`,
  story: cfg.story.length ? `<section>${heading("story")}<ol class="timeline">${cfg.story.map((s) => `<li class="appear">${text(s)}</li>`).join("")}</ol></section>` : "",
  gallery: cfg.gallery.length
    ? `<section>${heading("gallery")}<div class="appear"><div class="photos">${cfg.gallery.map((p, i) => `<button aria-label="${text(labels.photo)} ${i + 1}">${img(p.src, "", p.alt)}</button>`).join("")}</div>
    <div class="dots">${cfg.gallery.map((p, i) => `<button aria-label="${text(p.alt)}" class="${i ? "" : "active"}"></button>`).join("")}</div></div></section>`
    : "",
  venue: venueCards.length
    ? `<section>${heading("venue")}${venueCards.map(renderVenue).join("")}</section>`
    : "",
  rsvp: renderRSVP(),
  footer: `<footer>${img(art.flute, "flute appear")}${heading("footer", false)}
    <div class="appear"><p>${text(cfg.footer.message)}</p>${names()}<p class="signature">${text(cfg.familySignature)}</p>
    ${section.share ? `${divider}<p class="caps">${text(cfg.footer.share)}</p><a id="share" class="gold" target="_blank" rel="noopener noreferrer"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.8" d="M3 21l1.3-5A9.4 9.4 0 1112 21.4a10 10 0 01-4.5-1.1z"/><path fill="currentColor" d="M8.3 6.9c.5-.3 1.1-.2 1.4.4l1 2.2c.2.4-.6 1.2-1 1.6.9 1.6 1.9 2.5 3.5 3.2.6-.5.9-1.6 1.5-1.4l2.5 1.1c.6.3.2 1.8-.5 2.4-1.4 1.2-4.4.2-6.4-1.5-2.2-1.8-4.1-4.6-3.3-6.6z"/></svg>${text(cfg.footer.whatsapp)}</a>` : ""}
    ${cfg.footer.credit ? `<p><a href="${text(cfg.footer.creditLink)}">${text(cfg.footer.credit)}</a></p>` : ""}</div></footer>`,
};
$("main").innerHTML = Object.entries(parts)
  .filter(([key]) => section[key] !== false)
  .map(([, value]) => value)
  .join("");
$("#controls").innerHTML = `<button class="cue">${text(cover.scroll)}</button>
  ${cfg.music.enabled ? `<button class="music" aria-label="${text(labels.music)}" aria-pressed="false"><svg width="21" height="21" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M2 9h4l6-5v16l-6-5H2z"/><g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path class="playing" d="M15 8q4 4 0 8m3-11q7 7 0 14"/><path class="paused" d="m16 9 6 6m-6 0 6-6"/></g></svg></button>` : ""}`;
