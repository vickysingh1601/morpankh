"use strict";
// Draw the sky at a capped pixel density. Stop rendering while the tab is hidden.
function nightSky() {
  const canvas = $("#stars"),
    ctx = canvas.getContext("2d");
  const random = (n, fn) => Array.from({ length: n }, fn);
  const stars = random(cfg.motion.stars, () => [
    Math.random(),
    Math.random(),
    Math.random() ** 3 * 1.2 + 0.34,
    Math.random() * 6,
  ]);
  const petals = random(cfg.motion.petals, (_, i) => [
    Math.random(),
    12 + Math.random() * 11,
    i * 0.91,
    Math.random() * 9 + 6,
  ]);
  let w,
    h,
    frame,
    then = 0;
  function resize() {
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    const dpr = Math.min(2, devicePixelRatio);
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (motionOff) draw(0);
  }
  function draw(ms) {
    if (!motionOff) {
      frame = requestAnimationFrame(draw);
      if (ms - then < 30) return;
      then = ms;
    }
    const t = ms / 1000;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = "#fff7dc";
    for (const [u, v, s, p] of stars) {
      const x = u * w,
        y = v * h;
      ctx.globalAlpha = 0.48 + 0.44 * Math.sin(t * 1.46 + p);
      ctx.beginPath();
      ctx.arc(x, y, s, 0, Math.PI * 2);
      ctx.fill();
      if (s > 1.22) {
        ctx.globalAlpha *= 0.44;
        ctx.fillRect(x - s * 3, y - 0.33, s * 6, 0.66);
        ctx.fillRect(x - 0.33, y - s * 3, 0.66, s * 6);
      }
    }
    if (motionOff || !$("main").hidden || $("#cover")?.classList.contains("leaving")) return;
    for (const [u, d, delay, size] of petals) {
      if (t < delay) continue;
      const f = ((t - delay) / d) % 1;
      ctx.save();
      ctx.translate(u * w + Math.sin(f * 8 + delay) * 45, f * (h + 40) - 20);
      ctx.rotate(t * 1.28 + u * 7);
      ctx.scale(1, 0.65 + 0.34 * Math.sin(4 * t + u * 50));
      ctx.globalAlpha = 0.85;
      ctx.fillStyle = "#e3b64e";
      ctx.beginPath();
      ctx.moveTo(-size / 2, 0);
      ctx.quadraticCurveTo(0, -size * 0.36, size / 2, 0);
      ctx.quadraticCurveTo(0, size * 0.43, -size / 2, 0);
      ctx.fill();
      ctx.restore();
    }
  }
  resize();
  window.addEventListener("resize", resize);
  if (!motionOff) {
    frame = requestAnimationFrame(draw);
    document.addEventListener("visibilitychange", () => {
      cancelAnimationFrame(frame);
      if (!document.hidden) frame = requestAnimationFrame(draw);
    });
  }
}
function reveal() {
  const nodes = $$(".appear");
  if (motionOff || !window.IntersectionObserver) return nodes.forEach((n) => n.classList.add("visible"));
  const observer = new IntersectionObserver(
    (entries) => {
      for (const item of entries)
        if (item.isIntersecting) {
          item.target.classList.add("visible");
          observer.unobserve(item.target);
        }
    },
    { rootMargin: "0px 0px -5% 0px" },
  );
  nodes.forEach((n) => observer.observe(n));
}
let song;
if (cfg.music.enabled) {
  song = new Audio();
  song.preload = "none";
  song.loop = true;
  song.src = cfg.music.file;
  song.volume = cfg.music.volume;
  for (const event of ["play", "pause", "error"])
    song.addEventListener(event, () => {
      $(".music").setAttribute("aria-pressed", String(!song.paused && !song.error));
    });
  $(".music").onclick = () => (song.paused ? song.play().catch(() => {}) : song.pause());
}
function openInvitation() {
  const gate = $("#cover");
  if (gate.classList.contains("leaving")) return;
  gate.classList.add("leaving");
  gate.inert = true;
  if (song && cfg.music.playOnOpen) song.play().catch(() => {});
  setTimeout(
    () => {
      gate.remove();
      $("main").hidden = false;
      $("#controls").hidden = false;
      $("main").focus({ preventScroll: true });
      reveal();
    },
    motionOff ? 0 : Math.round(1440 / Math.max(0.1, cfg.motion.coverSpeed)),
  );
}
$("#cover").onclick = openInvitation;
$(".cue").onclick = () =>
  $("#hero").nextElementSibling?.scrollIntoView({ behavior: motionOff ? "instant" : "smooth" });
window.addEventListener("scroll", () => $(".cue").classList.toggle("gone", scrollY > 35), {
  passive: true,
});

function countdown() {
  const timer = $("#timer"),
    cells = $$("#timer strong");
  const midnight = Date.parse(cfg.date + "T00:00:00" + cfg.timezoneOffset);
  const target = cfg.time
    ? Date.parse(cfg.date + "T" + cfg.time + ":00" + cfg.timezoneOffset)
    : midnight;
  function update() {
    const now = Date.now(),
      seconds = Math.ceil((target - now) / 1000);
    if (seconds <= 0) {
      timer.hidden = true;
      $(".until").textContent = now < midnight + 86400000 ? cfg.countdown.today : cfg.countdown.married;
      return;
    }
    const values = [
      Math.floor(seconds / 86400),
      Math.floor(seconds / 3600) % 24,
      Math.floor(seconds / 60) % 60,
      seconds % 60,
    ];
    cells.forEach((cell, i) => (cell.textContent = String(values[i]).padStart(2, "0")));
    setTimeout(update, 1000 - (now % 1000) + 5);
  }
  update();
}
// The scratch layer has its own coordinate system so touch and mouse work at any width.
function scratch(button, index) {
  const canvas = button.querySelector("canvas"),
    c = canvas.getContext("2d", { willReadFrequently: true });
  const path = new Path2D(
    "M180 48 C133 11 124 0 89 0 C15 0 -23 97 16 172 Q43 238 180 324 Q317 238 344 172 C383 97 345 0 271 0 C236 0 227 11 180 48 Z",
  );
  const foil = c.createLinearGradient(10, 20, 330, 300);
  ["#bd8830", "#fff0b0", "#ffecb7", "#d29f45", "#ffda92"].forEach((color, i) =>
    foil.addColorStop([0, 0.34, 0.47, 0.58, 1][i], color),
  );
  c.fillStyle = foil;
  c.fill(path);
  c.fillStyle = "#fff7d9";
  c.textAlign = "center";
  for (const [x, y, s] of [
    [180, 146, 52],
    [112, 100, 26],
    [246, 99, 26],
  ]) {
    c.font = s + "px serif";
    c.fillText("✦", x, y);
  }
  let last = null,
    distance = 0;
  function finish() {
    if (button.classList.contains("revealed")) return;
    button.classList.add("revealed");
    button.setAttribute("aria-label", heartDates[index]);
    if ($(".heart:not(.revealed)")) return;
    $(".hint").textContent = cfg.countdown.revealed;
    $(".meet").hidden = false; // The countdown appears once every heart is scratched.
  }
  const point = (e) => {
    const box = canvas.getBoundingClientRect();
    return [((e.clientX - box.left) * 360) / box.width, ((e.clientY - box.top) * 324) / box.height];
  };
  button.onpointerdown = (e) => {
    if (e.button !== 0 || button.classList.contains("revealed")) return;
    button.classList.add("scratching");
    button.setPointerCapture(e.pointerId);
    last = point(e);
    distance = 0;
  };
  button.onpointermove = (e) => {
    if (!last) return;
    const next = point(e);
    distance += Math.hypot(last[0] - next[0], last[1] - next[1]);
    c.globalCompositeOperation = "destination-out";
    c.lineWidth = 79;
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(...last);
    c.lineTo(...next);
    c.stroke();
    last = next;
    if (distance > 535) finish();
  };
  button.onpointerup = () => {
    if (distance < 15) finish();
    last = null;
  };
  button.onpointercancel = () => (last = null);
  button.onclick = (e) => {
    if (e.detail === 0) finish();
  };
}
function gallery() {
  const strip = $(".photos"),
    photos = $$(".photos button"),
    dots = $$(".dots button"),
    dialog = document.createElement("dialog");
  dialog.setAttribute("aria-label", cfg.headings.gallery[1]);
  document.body.append(dialog);
  const n = photos.length;
  let current = 0,
    start;
  dialog.innerHTML = `<button aria-label="${text(labels.close)}" class="close">×</button><figure><img alt=""><figcaption></figcaption></figure>
    <button class="prev" aria-label="${text(labels.previous)}">‹</button><button class="next" aria-label="${text(labels.next)}">›</button>`;
  const jump = (i) =>
    strip.scrollTo({
      left: i * (photos[0].offsetWidth + parseFloat(getComputedStyle(strip).columnGap)),
      behavior: motionOff ? "instant" : "smooth",
    });
  function display(i) {
    current = (i + n) % n;
    const photo = cfg.gallery[current];
    $("dialog img").src = photo.src;
    $("dialog img").alt = photo.alt;
    $("figcaption").textContent = current + 1 + " / " + n;
  }
  strip.onscroll = () => {
    const active = Math.round(
      strip.scrollLeft / (photos[0].offsetWidth + parseFloat(getComputedStyle(strip).columnGap)),
    );
    dots.forEach((d, j) => d.classList.toggle("active", j === active));
  };
  dots.forEach((dot, i) => (dot.onclick = () => jump(i)));
  photos.forEach(
    (pic, i) =>
      (pic.onclick = () => {
        display(i);
        dialog.showModal();
      }),
  );
  $(".close").onclick = () => dialog.close();
  dialog.onclick = (e) => {
    if (e.target === dialog) dialog.close();
  };
  dialog.onclose = () => jump(current);
  $(".next").onclick = () => display(current + 1);
  $(".prev").onclick = () => display(current - 1);
  dialog.onkeydown = (e) => {
    if (e.key === "ArrowRight") display(current + 1);
    if (e.key === "ArrowLeft") display(current - 1);
  };
  dialog.ontouchstart = (e) => (start = e.touches[0].clientX);
  dialog.ontouchend = (e) => {
    const delta = e.changedTouches[0].clientX - start;
    if (Math.abs(delta) > 60) display(current - Math.sign(delta));
  };
}
function shareLink() {
  const msg = cfg.footer.shareMessage
    .replace("{couple}", couple)
    .replace("{city}", cfg.city)
    .replace("{date}", dateTitle);
  const url = new URL(cfg.publicURL || location.href);
  url.hash = "";
  url.search = "";
  if (groom !== cfg.groom) url.searchParams.set("groom", groom);
  if (bride !== cfg.bride) url.searchParams.set("bride", bride);
  $("#share").href =
    "https://wa.me/?text=" +
    encodeURIComponent(msg + (url.protocol === "https:" ? "\n" + url.href : ""));
}
async function rsvp() {
  const form = $("form"),
    status = $("#response"),
    actions = $("#actions");
  const submit = form.querySelector('[type="submit"]');
  let mode = r.mode === "auto" ? "whatsapp" : r.mode;
  function sync() {
    if (form.hidden) return; // A late change event must not clear the confirmation.
    const yes = form.elements.attendance.value === "yes";
    $("#attending").hidden = !yes;
    $$("#attending input").forEach((el) => (el.disabled = !yes));
    status.textContent = "";
  }
  form.onchange = sync;
  sync();
  const button = (caption, fn) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "outline";
    b.textContent = caption;
    b.onclick = fn;
    actions.append(b);
  };
  function edit() {
    actions.replaceChildren();
    form.hidden = false;
    status.textContent = "";
  }
  function draft(data) {
    const reply = [
      couple + " • RSVP",
      data.name,
      data.attendance === "yes" ? r.yes : r.no,
      data.events.join(", "),
      data.guests ? r.count + " " + data.guests : "",
      data.phone,
      data.message,
    ]
      .filter(Boolean)
      .join("\n");
    const url = "https://wa.me/" + r.whatsapp.replace(/\D/g, "") + "?text=" + encodeURIComponent(reply);
    const open = () => window.open(url, "_blank", "noopener,noreferrer");
    status.textContent = r.whatsapp ? r.addressed : r.draft;
    form.hidden = true;
    button(r.retry, open);
    button(r.copy, async (e) => {
      try {
        await navigator.clipboard.writeText(reply);
        e.target.textContent = r.copied;
      } catch {
        const box = document.createElement("textarea");
        box.value = reply;
        actions.append(box);
        box.select();
      }
    });
    button(r.edit, edit);
    open();
  }
  form.onsubmit = async (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    const data = {
      name: fd.get("name").trim(),
      attendance: fd.get("attendance"),
      events: fd.getAll("events"),
      guests: Number(fd.get("guests")),
      phone: fd.get("phone").trim(),
      message: fd.get("message").trim(),
    };
    if (data.attendance === "yes" && section.events && cfg.events.length && !data.events.length) {
      status.textContent = r.choose;
      return;
    }
    if (mode === "whatsapp") return draft(data);
    submit.disabled = true;
    try {
      const endpoint = mode === "endpoint" ? r.endpoint : "./api/rsvp";
      if (!endpoint) throw Error("Missing RSVP endpoint");
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
        signal: AbortSignal.timeout(15000),
      });
      if (!res.ok || (mode === "server" && !(await res.json()).saved)) throw Error("RSVP failed");
      form.hidden = true;
      status.textContent = r.success;
    } catch {
      status.textContent = r.error;
    } finally {
      submit.disabled = false;
    }
  };
  if (r.mode === "auto" && location.protocol.startsWith("http")) {
    try {
      const response = await fetch("./api/rsvp", { cache: "no-store" });
      if (response.ok && (await response.json()).available) mode = "server";
    } catch {
      /* Static sites use the explicit WhatsApp handoff. */
    }
  }
}
nightSky();
if ($("#timer")) {
  countdown();
  $$(".heart").forEach(scratch);
}
if ($(".photos")) gallery();
if ($("#share")) shareLink();
if ($("form")) rsvp();
