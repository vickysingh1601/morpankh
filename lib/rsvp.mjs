// Reply validation shared by the local server and the Vercel function.
import "../dist/config.js";

export const config = globalThis.WEDDING;

export function validate(body) {
  if (!body || typeof body !== "object") return null;
  const { name, phone = "", message = "", attendance, events = [], guests = 0 } = body;
  if (
    typeof name !== "string" ||
    !name.trim() ||
    name.length > 110 ||
    typeof phone !== "string" ||
    phone.length > 32 ||
    typeof message !== "string" ||
    message.length > 900
  )
    return null;
  if (!["yes", "no"].includes(attendance)) return null;
  if (!Number.isInteger(guests) || !Array.isArray(events)) return null;
  const validEvents = config.sections.events ? config.events.map((e) => e.name) : [];
  if (attendance === "yes") {
    if (guests < 1 || guests > config.rsvp.maxGuests || (validEvents.length && !events.length))
      return null;
    if (events.some((e) => !validEvents.includes(e)) || new Set(events).size !== events.length)
      return null;
  } else if (guests !== 0 || events.length) return null;
  return {
    at: new Date().toISOString(),
    name: name.trim(),
    attendance,
    guests,
    events,
    phone: phone.trim(),
    message: message.trim(),
  };
}
