// مواقيت الصلاة في الرياض: تُحسب على الجهاز بطريقة أم القرى (الفجر 18.5°، العشاء بعد المغرب بـ 90 دقيقة و120 في رمضان، العصر بالمذهب الشافعي)
const LAT = 24.7136, LON = 46.6753, TZ = 3, ZONE = "Asia/Riyadh";
const NAMES = { fajr: "الفجر", sunrise: "الشروق", dhuhr: "الظهر", asr: "العصر", maghrib: "المغرب", isha: "العشاء" };
const PRAYERS = ["fajr", "dhuhr", "asr", "maghrib", "isha"];

// from start.js, as they are
const DAY = 86400000;
const dayAt = (year, month, day) => Date.UTC(year, month - 1, day) / DAY;
const FORMATS = new Map(), formatOf = (locale, options) => { const key = locale + JSON.stringify(options); if (!FORMATS.has(key)) FORMATS.set(key, new Intl.DateTimeFormat(locale, options)); return FORMATS.get(key); };
const dayOf = (when, zone) => {
  if (typeof when === "string" && /^\d{4}-\d{2}-\d{2}([T ][\d:.]+)?$/.test(when)) return dayAt(+when.slice(0, 4), +when.slice(5, 7), +when.slice(8, 10));
  if (typeof when === "number" && Math.abs(when) < 1e7) return when;
  const date = new Date(typeof when === "number" && when >= 1e9 && when < 4e9 ? when * 1000 : when ?? NaN), p = {};
  if (isNaN(date)) return NaN;
  for (const { type, value } of formatOf("en-US", { timeZone: zone, year: "numeric", month: "numeric", day: "numeric" }).formatToParts(date)) p[type] = +value;
  return dayAt(p.year, p.month, p.day);
};
const partsOf = day => { const d = new Date(day * DAY); return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, n: d.getUTCDate(), weekday: d.getUTCDay() }; };
const FULL = { maxWidth: "infinity", maxHeight: "infinity" };
const system = ({ ground = { light: "#FFFFFF", dark: "#1F1F1F" }, well = { light: "#F4F4F4", dark: "#2C2C2C" }, ink = { light: "#1A1A1A", dark: "#EFEFEF" }, gray = { light: "#1A1A1AB3", dark: "#EFEFEFB3" }, accent = ink, muted = { light: "#1A1A1A9E", dark: "#EFEFEF8C" } } = {}) => {
  const t = (s, font, weight, o = {}) => Text(String(s), { font, weight, color: ink, lineLimit: 1, ...o });
  return { ground, well, ink, gray, accent, muted, t, second: (s, font = 15, o = {}) => t(s, font, "regular", { color: gray, ...o }),
    root: { containerBackground: { linear: [ground, ground] }, tint: accent, color: ink, lineGap: 3, padding: 4, ...FULL } }; };

const GOLD = "#F2C46D";
const { t, second, muted, root } = system({ ground: { light: "#0E2A47", dark: "#0B1E33" }, well: { light: "#18385A", dark: "#132B45" }, ink: "#EEF3F8", gray: "#EEF3F8B3", muted: "#EEF3F88C", accent: GOLD });
const INK = root.color, LEFT = { textAlign: "leading", maxWidth: "infinity", frameAlign: "leading" };

// حساب موقع الشمس والأوقات
const R = Math.PI / 180, fix = (a, b) => ((a % b) + b) % b;
const julian = (y, m, d) => { if (m <= 2) { y--; m += 12; } const A = Math.floor(y / 100), B = 2 - A + Math.floor(A / 4); return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + d + B - 1524.5; };
const sunAt = jd => {
  const D = jd - 2451545, g = fix(357.529 + 0.98560028 * D, 360) * R, q = fix(280.459 + 0.98564736 * D, 360);
  const L = fix(q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g), 360) * R, e = (23.439 - 0.00000036 * D) * R;
  const ra = fix(Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)) / R / 15, 24);
  return { decl: Math.asin(Math.sin(e) * Math.sin(L)), eqt: q / 15 - ra };
};
const hijriMonth = day => { try { const p = formatOf("en-u-ca-islamic-umalqura", { month: "numeric", timeZone: "UTC" }).formatToParts(new Date(day * DAY + DAY / 2)).find(x => x.type === "month"); return p ? +p.value : 0; } catch (e) { return 0; } };
const CACHE = new Map(), NUM = new Intl.NumberFormat("ar-SA");
const timesFor = day => {
  if (CACHE.has(day)) return CACHE.get(day);
  const { year, month, n } = partsOf(day), jd = julian(year, month, n) - LON / (15 * 24), lat = LAT * R;
  const noon = t => fix(12 - sunAt(jd + t).eqt, 24);
  const at = (alt, t, before) => { const { decl } = sunAt(jd + t), c = (Math.sin(alt * R) - Math.sin(decl) * Math.sin(lat)) / (Math.cos(decl) * Math.cos(lat)), T = Math.acos(Math.max(-1, Math.min(1, c))) / R / 15; return noon(t) + (before ? -T : T); };
  const asrAlt = t => { const { decl } = sunAt(jd + t); return Math.atan(1 / (1 + Math.tan(Math.abs(lat - decl)))) / R; };
  let h = { fajr: 5, sunrise: 6, dhuhr: 12, asr: 13, maghrib: 18 };
  for (let i = 0; i < 2; i++) { const p = k => h[k] / 24; h = { fajr: at(-18.5, p("fajr"), true), sunrise: at(-0.833, p("sunrise"), true), dhuhr: noon(p("dhuhr")), asr: at(asrAlt(p("asr")), p("asr"), false), maghrib: at(-0.833, p("maghrib"), false) }; }
  const local = {}; for (const k in h) local[k] = h[k] + TZ - LON / 15;
  local.isha = local.maghrib + (hijriMonth(day) === 9 ? 2 : 1.5);
  const list = ["fajr", "sunrise", "dhuhr", "asr", "maghrib", "isha"].map(id => ({ id, name: NAMES[id], at: Math.round((day * 24 + local[id] - TZ) * 60) * 60000, prayer: id !== "sunrise" }));
  CACHE.set(day, list); return list;
};
const nextOf = now => { const today = dayOf(now, ZONE); return timesFor(today).find(p => p.prayer && p.at > now) ?? timesFor(today + 1)[0]; };
const clockOf = ctx => (ms, ampm = true) => formatOf("ar-SA", { hour: "numeric", minute: "2-digit", hour12: ctx.units.hours !== 24, timeZone: ZONE }).formatToParts(new Date(ms)).filter(p => ampm || p.type !== "dayPeriod").map(p => p.value).join("").trim();
const hijriOf = (day, weekday) => { try { return formatOf("ar-SA-u-ca-islamic-umalqura", { weekday: weekday ? "long" : undefined, day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(day * DAY + DAY / 2)); } catch (e) { return ""; } };

// الشكل: مسار الشمس من الفجر إلى العشاء. موضع كل نقطة هو وقتها، والخط الأفقي هو الأفق
const arc = (w, h, list, now, next, big, o = {}) => {
  const p = big ? 8 : 6, start = list[0].at - 40 * 60000, end = list[5].at + 40 * 60000, share = ms => Math.max(0, Math.min(1, (ms - start) / (end - start)));
  const pos = ms => { const s = share(ms); return { x: p + s * (w - 2 * p), y: p + (1 - 2 * s) ** 2 * (h - 2 * p) }; };
  const dot =(ms, d, fill) => { const { x, y } = pos(ms); return Circle({ fill, width: d, height: d, offset: { x: x - d / 2, y: y - d / 2 } }); };
  return ZStack({ align: "topLeading", width: w, height: h, frameAlign: "topLeading", ...o },
    Path({ d: [["M", 0, 1], ["Q", 0.5, -1, 1, 1], ["Z"]], fill: { color: INK, opacity: 0.07 }, width: w - 2 * p, height: h - 2 * p, offset: { x: p, y: p } }),
    Path({ d: [["M", 0, 1], ["Q", 0.5, -1, 1, 1]], stroke: { color: INK, opacity: 0.35 }, lineWidth: 2, lineCap: "round", width: w - 2 * p, height: h - 2 * p, offset: { x: p, y: p } }),
    list.filter(x => x.prayer).map(x => dot(x.at, x.id === next.id ? (big ? 16 : 12) : (big ? 8 : 6), x.id === next.id ? GOLD : x.at <= now ? INK : { color: INK, opacity: 0.45 })));
};

// أعمدة الصلوات الخمس: الاسم فوق الوقت، والقادمة بالذهبي
const columns = (list, next, clock, font, w) => HStack({ spacing: 0, width: w },
  list.filter(x => x.prayer).map(x => { const on = x.id === next.id; return VStack({ spacing: font > 13 ? 6 : 4, maxWidth: "infinity" },
    t(x.name, font, on ? "semibold" : "regular", { color: on ? GOLD : root.color, minScale: 0.85 }),
    t(clock(x.at), font, on ? "semibold" : "regular", { color: on ? GOLD : muted, minScale: 0.85 })); }));

const countdown = (next, font, o = {}) => Text({ date: next.at, style: "timer", font, weight: "bold", color: GOLD, accentable: true, monospacedDigit: true, lineLimit: 1, minScale: 0.85, ...LEFT, ...o });

widget = {
  layout: 2,
  initialState: {},
  refreshMinutes: 360,
  timeline(ctx) {
    const today = dayOf(ctx.now, ZONE), out = [];
    for (const day of [today, today + 1, today + 2]) { out.push({ at: day * DAY - TZ * 3600000 + 1000, state: {} }); timesFor(day).forEach(x => out.push({ at: x.at + 1000, state: {} })); }
    return out.filter(e => e.at > ctx.now).sort((a, b) => a.at - b.at).slice(0, 24);
  },
  render(ctx) {
    const f = ctx.family, W = ctx.width, H = ctx.height, now = ctx.now, today = dayOf(now, ZONE), list = timesFor(today), next = nextOf(now), clock = clockOf(ctx);
    const label = "صلاة " + next.name + (f === "small" ? "" : " بعد"), base = { ...root, design: "rounded", align: "leading", spacing: 0 }, w = W - 40;
    if (f === "small") return VStack(base,
      t(label, 17, "semibold", { ...LEFT, minScale: 0.85 }), countdown(next, 28, { minScale: 0.7 }), t("الساعة " + clock(next.at), 13, "regular", { color: muted, ...LEFT, padding: { top: 2 } }),
      Spacer({ minLength: 4 }), arc(w + 8, 36, list, now, next, false, { margin: { horizontal: -4 } }));
    // من المتوسط فما فوق: العدّاد داخل قوس الشمس
    const wide = { margin: { horizontal: -4 } }, CENTER = { textAlign: "center", maxWidth: "infinity", frameAlign: "center" };
    const arch = (h, size, big) => ZStack({ align: "bottom", width: w + 8, height: h, ...wide }, arc(w + 8, h, list, now, next, big),
      VStack({ spacing: 2, padding: { bottom: big ? 24 : 4 } }, second(label, 15, { ...CENTER, minScale: 0.85 }), countdown(next, size, CENTER)));
    if (f === "medium") return VStack({ ...base, spacing: 6 }, arch(76, 28, false), Spacer({ minLength: 0 }), columns(list, next, clock, 13, w));
    const xl = f === "extraLarge", tomorrow = timesFor(today + 1), sunrise = list[1], sunset = list[4], length = Math.round((sunset.at - sunrise.at) / 60000);
    const head = HStack({ spacing: 8, maxWidth: "infinity" }, second(hijriOf(today, true), 15, { ...LEFT, minScale: 0.85 }), second("الرياض", 15, { fixedSize: true }));
    const facts = HStack({ spacing: 0, maxWidth: "infinity" }, second("الشروق " + clock(sunrise.at), 13), Spacer(), second("النهار " + NUM.format(Math.floor(length / 60)) + " س " + NUM.format(length % 60) + " د", 13));
    if (!xl) return VStack({ ...base, spacing: 12 }, head, arch(H - 40 - 116, 48, true), columns(list, next, clock, 15, w), facts);
    const nextDay = VStack({ align: "leading", spacing: 8, maxWidth: "infinity" }, second("غدًا، " + hijriOf(today + 1, true), 15, LEFT), columns(tomorrow, { id: "" }, clock, 15, w));
    return VStack({ ...base, spacing: 16 }, head, arch(H - 40 - 240, 48, true), columns(list, next, clock, 15, w), facts, Divider({ color: { color: INK, opacity: 0.2 } }), nextDay, Spacer({ minLength: 0 }));
  },
  lockScreen: {
    circular: ctx => { const n = nextOf(ctx.now); return VStack({ spacing: 0 }, Text(n.name, { font: 13, weight: "semibold", lineLimit: 1, minScale: 0.6 }), Text(clockOf(ctx)(n.at, false), { font: 17, weight: "bold", lineLimit: 1, minScale: 0.6 })); },
    rectangular: ctx => { const n = nextOf(ctx.now), clock = clockOf(ctx); return VStack({ align: "leading", spacing: 0, maxWidth: "infinity", frameAlign: "leading" },
      Text("صلاة " + n.name + " " + clock(n.at), { font: 15, weight: "semibold", lineLimit: 1, minScale: 0.6 }),
      HStack({ spacing: 4 }, Text("بعد", { font: 15, color: "secondary" }), Text({ date: n.at, style: "relative", font: 15, lineLimit: 1, color: "secondary" }))); },
    inline: ctx => { const n = nextOf(ctx.now); return Text(n.name + " " + clockOf(ctx)(n.at)); },
  },
};
