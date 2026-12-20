// Três hábitos: 3 metas com contagem por toque, cada uma por dia ou por semana, e um modo de edição no próprio widget.
const NAMES = ["Creatina", "Ler", "Esporte", "Água", "Comer", "Meditar"];
const MAXG = 20;
const P = (light, dark) => ({ light, dark });
// Black and white, with thin blue lines that glow a little.
const GROUND = "#000000", WELL = "#1C1C1E", INK = "#FFFFFF", GRAY = "#FFFFFFA8", ACC = "#2EA8FF", MUTED = "#FFFFFF8C";
const TRACK = { color: INK, opacity: 0.1 };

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
const daysFrom = (first, n) => Array.from({ length: n }, (_, i) => first + i);
const midnights = (now, n = 3) => Array.from({ length: n }, (_, i) => { const d = new Date(now); return { at: new Date(d.getFullYear(), d.getMonth(), d.getDate() + i + 1).getTime() + 1000, state: {} }; });
const weekOf = (day, firstWeekday = 0) => daysFrom(day - (partsOf(day).weekday - firstWeekday + 7) % 7, 7);

const FULL = { maxWidth: "infinity", maxHeight: "infinity" };
const system = ({ ground = { light: "#FFFFFF", dark: "#1F1F1F" }, well = { light: "#F4F4F4", dark: "#2C2C2C" }, ink = { light: "#1A1A1A", dark: "#EFEFEF" }, gray = { light: "#1A1A1AB3", dark: "#EFEFEFB3" }, accent = ink, muted = { light: "#1A1A1A9E", dark: "#EFEFEF8C" } } = {}) => {
  const t = (s, font, weight, o = {}) => Text(String(s), { font, weight, color: ink, lineLimit: 1, ...o }), pill = (label, color, { icon, font = 15, ...o }) => HStack({ spacing: 6, clip: "capsule", ...o }, icon ? Icon(icon, { font: 17, weight: "semibold", color }) : null, t(label, font, "semibold", { color, padding: { trailing: icon ? 4 : 0 } }));
  return { ground, well, ink, gray, accent, muted, t, second: (s, font = 15, o = {}) => t(s, font, "regular", { color: gray, ...o }),
    main: (label, action, args, o) => Button({ action, args, hidden: o?.hidden }, pill(label, ground, { height: 40, padding: { horizontal: 16 }, background: ink, ...o, hidden: undefined })),
    quiet: (label, action, args, o) => Button({ action, args, hidden: o?.hidden }, pill(label, ink, { height: 32, padding: { horizontal: 12 }, border: { color: { color: ink, opacity: 0.2 }, width: 1 }, ...o, hidden: undefined })),
    round: (icon, label, action, args, o) => Button({ action, args, hidden: o?.hidden }, Icon(icon, { label, font: 17, color: gray, width: 32, height: 32, ...o, hidden: undefined })),
    root: { containerBackground: { linear: [ground, ground] }, tint: accent, color: ink, lineGap: 3, padding: 4, ...FULL } }; };

const { t, second, main, quiet, round, root } = system({ ground: GROUND, well: WELL, ink: INK, gray: GRAY, accent: ACC, muted: MUTED });
const LEFT = { maxWidth: "infinity", frameAlign: "leading" };

// Counting: 1 log by day, { day: { name: taps } }. A weekly goal adds up Monday to today.
const todayOf = ctx => dayOf(ctx.now, ctx.timeZone);
const got = (ctx, name, day) => ctx.state.log[day]?.[name] ?? 0;
function countOf(ctx, s) {
  const d = todayOf(ctx);
  if (s.per === "d") return got(ctx, s.n, d);
  return weekOf(d, 1).filter(x => x <= d).reduce((n, x) => n + got(ctx, s.n, x), 0);
}
const info = ctx => ctx.state.slots.map((s, i) => { const c = countOf(ctx, s); return { ...s, i, c, done: c >= s.goal, share: Math.min(1, c / s.goal) }; });
const per = x => (x.per === "d" ? "hoje" : "semana");
const tally = x => x.c + "/" + x.goal;

// Parts
const check = (done, font) => Icon("check-circle", { font, style: "fill", color: ACC, hidden: !done, label: "Meta feita" });
// A thin blue edge over a pale wider one: a soft neon line around each track.
const pillar = (share, w, h, r) => ZStack({ align: "bottom", width: w, height: h },
  RoundedRectangle({ radius: r, stroke: ACC, lineWidth: 5, opacity: 0.2 }),
  ZStack({ align: "bottom", width: w, height: h, cornerRadius: r }, Rectangle({ fill: TRACK }), Rectangle({ fill: ACC, height: share * h, accentable: true })),
  RoundedRectangle({ radius: r, stroke: ACC, lineWidth: 1.5 }));
const bar = (share, w, h) => ZStack({ align: "leading", width: w, height: h },
  Capsule({ stroke: ACC, lineWidth: 5, opacity: 0.2 }),
  ZStack({ align: "leading", width: w, height: h, clip: "capsule" }, Rectangle({ fill: TRACK }), Rectangle({ fill: ACC, width: share * w, accentable: true })),
  Capsule({ stroke: ACC, lineWidth: 1.5 }));
const side = ctx => VStack({ spacing: 0, width: 32, maxHeight: "infinity", margin: { trailing: -4 } },
  round("pencil-simple", "Editar hábitos", "edit"), Spacer({ minLength: 8 }),
  round("arrow-bend-up-left", "Desfazer", "undo", null, { hidden: !ctx.state.undo.length }));

function dotsBlock(ctx, hs, w, rows, named) {
  const cw = (w - 16) / 3, d = todayOf(ctx), days = daysFrom(d - rows * 7 + 1, rows * 7);
  return VStack({ align: "leading", spacing: 8, width: w },
    t(rows === 1 ? "Últimos 7 dias" : "Últimas " + rows + " semanas", 15, "semibold"),
    HStack({ spacing: 8, align: "top" }, hs.map(x => VStack({ align: "leading", spacing: 4, width: cw },
      named ? second(x.n, 13) : null,
      Dots({ data: days.map(day => { const g = got(ctx, x.n, day); return x.per === "d" ? Math.min(1, g / x.goal) : g > 0 ? 1 : 0; }), columns: 7, gap: 0.3, color: ACC, today: days.length - 1, width: cw, height: rows * cw / 7 })))));
}

// Views
function smallView(ctx, hs) {
  const rowW = ctx.width - 80;
  const rows = hs.map(x => Button({ action: "tap", args: { i: x.i } }, VStack({ align: "leading", spacing: 4, width: rowW, height: 38, frameAlign: "leading" },
    HStack({ spacing: 4 }, second(x.n, 13, LEFT), check(x.done, 13)),
    HStack({ spacing: 6 }, bar(x.share, rowW - 50, 8), t(tally(x), 15, "bold", { width: 44, frameAlign: "trailing", monospacedDigit: true, minScale: 0.7, contentTransition: "numericText" })))));
  return HStack({ spacing: 8, ...FULL }, VStack({ spacing: 4 }, rows), side(ctx));
}

function mediumView(ctx, hs) {
  const cw = (ctx.width - 96) / 3, h = ctx.height - 40;
  const cols = hs.map(x => Button({ action: "tap", args: { i: x.i } }, VStack({ align: "leading", spacing: 6, width: cw, height: h, frameAlign: "topLeading" },
    t(x.n, 15, "semibold"),
    HStack({ spacing: 8, align: "bottom" }, pillar(x.share, 24, h - 24, 8),
      VStack({ align: "leading", spacing: 2, maxWidth: "infinity", frameAlign: "leading" },
        check(x.done, 17), t(tally(x), 28, "bold", { minScale: 0.6, contentTransition: "numericText" }), second(per(x), 13))))));
  return HStack({ spacing: 8, ...FULL }, HStack({ spacing: 8 }, cols), side(ctx));
}

function bigView(ctx, hs, w, h, xl) {
  const cw = (w - 16) / 3, rows = xl ? 4 : 1, dotsH = 26 + rows * cw / 7, ph = h - 44 - 79 - 16 - dotsH - 16;
  return VStack({ align: "leading", spacing: 0, width: w, maxHeight: "infinity", frameAlign: "top" },
    HStack({ spacing: 8, height: 32, margin: { trailing: -4 } }, t("Metas", 17, "semibold", LEFT),
      round("arrow-bend-up-left", "Desfazer", "undo", null, { hidden: !ctx.state.undo.length }), round("pencil-simple", "Editar hábitos", "edit")),
    Spacer({ minLength: 12 }),
    HStack({ spacing: 8, align: "top" }, hs.map(x => Button({ action: "tap", args: { i: x.i } }, VStack({ align: "leading", spacing: 2, width: cw },
      t(x.n, 15, "semibold"), t(tally(x), 34, "bold", { minScale: 0.6, contentTransition: "numericText" }),
      HStack({ spacing: 4 }, second(per(x), 13), check(x.done, 13)),
      Spacer({ minLength: 16 }), pillar(x.share, cw, ph, 14))))),
    Spacer({ minLength: 16 }), dotsBlock(ctx, hs, w, rows, false));
}

// Editing: tap the name to change the habit, - and + for the goal, the period button for day or week.
function nameRow(x, w, wide) {
  const name = (bw, caret) => Button({ action: "pick", args: { i: x.i, d: 1 } }, HStack({ spacing: 6, width: bw, height: 32, border: { color: ACC, width: 1 }, cornerRadius: 10 },
    t(x.n, 15, "semibold"), caret ? Icon("caret-right", { font: 13, weight: "bold", color: GRAY }) : null));
  return wide ? HStack({ spacing: 8 }, round("caret-left", "Hábito " + (x.i + 1) + ", anterior da lista", "pick", { i: x.i, d: -1 }), name(w - 80, false), round("caret-right", "Hábito " + (x.i + 1) + ", próximo da lista", "pick", { i: x.i, d: 1 })) : name(w, true);
}
function goalRow(x, w, wide) {
  const minus = round("minus", "Menos 1 na meta de " + x.n, "goal", { i: x.i, d: -1 }, { hidden: x.goal <= 1, color: INK });
  const plus = round("plus", "Mais 1 na meta de " + x.n, "goal", { i: x.i, d: 1 }, { hidden: x.goal >= MAXG, color: INK });
  if (!wide) return HStack({ spacing: 4 }, minus, t(x.goal + "x", 17, "bold", { width: w - 72, contentTransition: "numericText" }), plus);
  return HStack({ spacing: 8 }, minus, t(x.goal + "x", 17, "bold", { width: 40, contentTransition: "numericText" }), plus, Spacer({ minLength: 8 }),
    quiet(x.per === "d" ? "Por dia" : "Por semana", "per", { i: x.i }, { width: 124, label: x.n }));
}
function oneEditor(ctx, hs, k) {
  const x = hs[k], w = ctx.width - 40;
  if (ctx.family === "small") {
    const last = k === 2;
    return VStack({ spacing: 13, ...FULL }, nameRow(x, w, false), goalRow(x, w, false),
      HStack({ spacing: 4 }, quiet(x.per === "d" ? "Diária" : "Semanal", "per", { i: x.i }, { font: 13, maxWidth: "infinity", margin: { leading: -4 } }),
        last ? round("check", "Concluir edição", "done", null, { color: ACC }) : round("arrow-right", "Próximo hábito, " + (k + 2) + " de 3", "next", null, { color: INK })));
  }
  return HStack({ spacing: 12, ...FULL }, pillar(x.share, 24, ctx.height - 40, 8), VStack({ spacing: 13, ...FULL },
    HStack({ spacing: 8, height: 32 }, t("Hábito " + (k + 1) + " de 3", 15, "semibold", { color: GRAY, ...LEFT }),
      round("arrow-right", "Próximo hábito", "next", null, { color: INK }), round("check", "Concluir edição", "done", null, { color: ACC })),
    nameRow(x, w - 36, true), goalRow(x, w - 36, true)));
}
function allEditor(ctx, hs, w, xl) {
  return VStack({ align: "leading", spacing: xl ? 24 : 16, width: w, maxHeight: "infinity", frameAlign: "top" },
    HStack({ spacing: 8, height: 36 }, t("Editar metas", 17, "semibold", LEFT), main("Pronto", "done", null, { icon: "check", height: 36, margin: { trailing: -4 } })),
    hs.map(x => VStack({ align: "leading", spacing: 6 }, xl ? second("Hábito " + (x.i + 1), 13) : null, nameRow(x, w, true), goalRow(x, w, true))),
    xl ? dotsBlock(ctx, hs, w, 4, false) : null, Spacer({ minLength: 0 }));
}

widget = {
  layout: 2,
  initialState: { slots: [{ n: "Creatina", goal: 1, per: "d" }, { n: "Esporte", goal: 3, per: "w" }, { n: "Água", goal: 8, per: "d" }], log: {}, undo: [], edit: {} },
  refreshMinutes: 720,
  timeline(ctx) { return midnights(ctx.now); },
  actions: {
    tap(ctx, a) {
      const s = ctx.state.slots[a.i], d = todayOf(ctx), log = ctx.state.log;
      log[d] = log[d] || {};
      log[d][s.n] = Math.min(99, (log[d][s.n] ?? 0) + 1);
      ctx.state.undo = [...ctx.state.undo, [d, s.n]].slice(-20);
      for (const k of Object.keys(log)) if (+k < d - 130) delete log[k];
    },
    undo(ctx) { const u = ctx.state.undo.pop(); if (u && got(ctx, u[1], u[0]) > 0) ctx.state.log[u[0]][u[1]]--; },
    edit(ctx) { ctx.state.edit[ctx.family] = 0; },
    next(ctx) { ctx.state.edit[ctx.family] = ((ctx.state.edit[ctx.family] ?? 0) + 1) % 3; },
    done(ctx) { delete ctx.state.edit[ctx.family]; },
    pick(ctx, a) {
      const used = ctx.state.slots.filter((_, j) => j !== a.i).map(s => s.n);
      let k = Math.max(0, NAMES.indexOf(ctx.state.slots[a.i].n));
      do { k = (k + a.d + NAMES.length) % NAMES.length; } while (used.includes(NAMES[k]));
      ctx.state.slots[a.i].n = NAMES[k];
    },
    goal(ctx, a) { const s = ctx.state.slots[a.i]; s.goal = Math.max(1, Math.min(MAXG, s.goal + a.d)); },
    per(ctx, a) { const s = ctx.state.slots[a.i]; s.per = s.per === "d" ? "w" : "d"; },
  },
  leftOut: { large: ["next"], extraLarge: ["next"] },
  render(ctx) {
    const hs = info(ctx), f = ctx.family, k = ctx.state.edit?.[f], editing = k !== undefined && k !== null;
    const w = ctx.width - 40, h = ctx.height - 40, half = (w - 32) / 2;
    let body;
    if (f === "small") body = editing ? oneEditor(ctx, hs, k) : smallView(ctx, hs);
    else if (f === "medium") body = editing ? oneEditor(ctx, hs, k) : mediumView(ctx, hs);
    else if (f === "extraWide") body = HStack({ spacing: 32, align: "top", ...FULL }, editing ? allEditor(ctx, hs, half, false) : bigView(ctx, hs, half, h, false),
      dotsBlock(ctx, hs, half, Math.floor((h - 46) / ((half - 16) / 21)), true));
    else body = editing ? allEditor(ctx, hs, w, f === "extraLarge") : bigView(ctx, hs, w, h, f === "extraLarge");
    return VStack({ ...root, spacing: 0 }, body);
  },
  extraWide: ctx => widget.render(ctx),
  lockScreen: {
    circular: ctx => { const n = info(ctx).filter(x => x.done).length; return Gauge({ value: n, min: 0, max: 3, valueLabel: n + "/3", label: "Metas", style: "circularCapacity" }); },
    rectangular: ctx => VStack({ align: "leading", spacing: 0, maxWidth: "infinity", frameAlign: "leading" },
      info(ctx).map((x, i) => Text(x.n + " " + tally(x) + (x.done ? " ✓" : ""), { font: 15, weight: i === 0 ? "semibold" : "regular", lineLimit: 1, minScale: 0.6 }))),
    inline: ctx => Text(info(ctx).filter(x => x.done).length + " de 3 metas feitas", { lineLimit: 1 }),
  },
};
