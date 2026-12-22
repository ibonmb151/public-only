// Ibon Calendar · widget para Scriptable (iPhone)
// Pantalla de inicio:
//   mediano → "Inicio 1": la siguiente tarea en grande, la siguiente y el próximo examen
//   grande  → "Inicio 2": los próximos 7 días con un punto por tarea y la lista de próximas
//   pequeño → la siguiente tarea con su cuenta atrás
// Pantalla de bloqueo:
//   circular    → "Bloqueo 4": anillo que se llena según se acerca la fecha.
//                  Parámetro del widget: 1, 2, 3 o 4 = qué tarea mostrar (1 = la siguiente).
//   rectangular → la siguiente tarea con su tipo
//   en línea    → la siguiente tarea en una línea
// Pila de días (pantalla de inicio): añade varios widgets de Scriptable en una pila y pon en cada
// uno el parámetro d0 (hoy), d1 (mañana), d2 ... d6. Deslizando la pila cambias de día sin abrir nada.
// Al tocar uno de estos widgets se abre la app Calendario, no Scriptable.
// Toda zona del widget se puede pulsar: abre este mismo script con el detalle del día
// (qué se entrega, temas y duración del examen, o en qué app está la presentación).
// Se adapta solo al modo claro u oscuro del iPhone.

const DATA_URL = "https://raw.githubusercontent.com/ibonmb151/public-only/main/widgets/ibon-calendar.json";
const CACHE = "ibon-calendar.json";

// ---------- colores (claro, oscuro) ----------
const dyn = (claro, oscuro, a = 1) => Color.dynamic(new Color(claro, a), new Color(oscuro, a));
const C = {
  fondo: dyn("#F4F6FB", "#1C1C1E"),
  tarjeta: dyn("#FFFFFF", "#2C2C2E"),
  texto: dyn("#2B2D42", "#F2F2F7"),
  suave: dyn("#5A6178", "#A1A1AA"),
  hoyFondo: dyn("#2B2D42", "#F2F2F7"),
  hoyTexto: dyn("#FFFFFF", "#1C1C1E"),
};
const TIPO = {
  ENTREGA: { marca: dyn("#4A9FD0", "#9FD8F5"), tinte: dyn("#BFE3F7", "#9FD8F5", 0.28), etiqueta: "ENTREGA" },
  EXAMEN: { marca: dyn("#D9675A", "#FF9A8A"), tinte: dyn("#FFB3A8", "#FF9A8A", 0.28), etiqueta: "EXAMEN" },
  "EXPOSICIÓN": { marca: dyn("#9A6FD6", "#C7A6FF"), tinte: dyn("#D4B8F5", "#C7A6FF", 0.28), etiqueta: "EXPOSICIÓN" },
};
TIPO.VISITA = { marca: dyn("#2F9E84", "#9FE8D2"), tinte: dyn("#B9EFE0", "#9FE8D2", 0.25), etiqueta: "VISITA" };
TIPO.HITO = { marca: dyn("#6B6F8A", "#C8CBDB"), tinte: dyn("#E0E2EC", "#C8CBDB", 0.2), etiqueta: "HITO" };
TIPO.ESTUDIO = { marca: dyn("#B7791F", "#FFD27A"), tinte: dyn("#FFE7B8", "#FFD27A", 0.25), etiqueta: "ESTUDIO" };
const tipoDe = (e) => TIPO[e.tipo] || TIPO.ENTREGA;

// ---------- datos ----------
async function cargar() {
  const fm = FileManager.local();
  const ruta = fm.joinPath(fm.documentsDirectory(), CACHE);
  try {
    const datos = await new Request(DATA_URL).loadJSON();
    if (Array.isArray(datos)) { fm.writeString(ruta, JSON.stringify(datos)); return datos; }
  } catch (err) { /* sin conexión: se usa la copia guardada */ }
  if (fm.fileExists(ruta)) return JSON.parse(fm.readString(ruta));
  return null;
}

const dia0 = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
const fechaDe = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const diasHasta = (e) => Math.round((fechaDe(e.fecha) - dia0(new Date())) / 864e5);
const DIAS = ["DOM", "LUN", "MAR", "MIÉ", "JUE", "VIE", "SÁB"];
const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

function pendientes(datos) {
  const ahora = new Date();
  return datos
    .filter((e) => e.tipo !== "HITO")
    .filter((e) => {
      if (!e.hora) return fechaDe(e.fecha) >= dia0(ahora);
      const [h, m] = e.hora.split(":").map(Number);
      const f = fechaDe(e.fecha); f.setHours(h, m);
      return f >= ahora;
    })
    .sort((a, b) => (a.fecha + (a.hora || "99")).localeCompare(b.fecha + (b.hora || "99")));
}
function cuando(e) {
  const n = diasHasta(e);
  const h = e.hora ? ` · ${e.hora}` : "";
  if (n <= 0) return `hoy${h}`;
  if (n === 1) return `mañana${h}`;
  const d = fechaDe(e.fecha);
  return `${DIAS[d.getDay()].toLowerCase()} ${d.getDate()} ${MESES[d.getMonth()]}${h}`;
}
const cuenta = (e) => { const n = diasHasta(e); return n <= 0 ? "Hoy" : `${n} d`; };

const urlDia = (s) => `scriptable:///run/${encodeURIComponent(Script.name())}?dia=${s}`;
function detalleTxt(e) {
  const l = [];
  if (e.tipo === "ENTREGA") l.push("Qué se entrega: " + (e.entregables || "Por confirmar"));
  if (e.tipo === "EXAMEN") { l.push("Temas: " + (e.temas || "Por confirmar")); l.push("Duración: " + (e.duracion || "Por confirmar")); }
  if (e.tipo === "EXPOSICIÓN") l.push("Presentación en: " + (e.app || "Por confirmar"));
  return l.join("\n");
}

// ---------- piezas ----------
function txt(st, s, font, col, lineas = 1) {
  const t = st.addText(s); t.font = font; t.textColor = col; t.lineLimit = lineas; t.minimumScaleFactor = 0.75; return t;
}
function tarjeta(st, e, grande) {
  const tp = tipoDe(e);
  const c = st.addStack(); c.layoutVertically(); c.backgroundColor = tp.tinte; c.cornerRadius = grande ? 16 : 14; c.url = urlDia(e.fecha);
  c.setPadding(grande ? 10 : 8, 10, grande ? 10 : 8, 10);
  txt(c, `${tp.etiqueta} · ${e.asignatura.toUpperCase()}`, Font.boldSystemFont(9), tp.marca);
  if (grande) { c.addSpacer(2); txt(c, cuenta(e), Font.heavySystemFont(30), C.texto); }
  c.addSpacer(2);
  txt(c, e.titulo, Font.boldSystemFont(grande ? 14 : 12), C.texto, grande ? 2 : 1);
  txt(c, cuando(e), Font.systemFont(10), C.suave);
  if (grande) c.addSpacer();
  return c;
}

const sinEstudio = (l) => l.filter((e) => e.tipo !== "ESTUDIO");

// Mediano: "Inicio 1"
function mediano(w, lista) {
  lista = sinEstudio(lista);
  const noExamen = lista.filter((e) => e.tipo !== "EXAMEN");
  const examen = lista.find((e) => e.tipo === "EXAMEN");
  const fila = w.addStack(); fila.spacing = 8;
  const izq = noExamen[0] || lista[0];
  if (izq) { const t = tarjeta(fila, izq, true); t.size = new Size(170, 0); }
  const der = fila.addStack(); der.layoutVertically(); der.spacing = 8;
  const pequeñas = [noExamen[1], examen].filter(Boolean);
  pequeñas.forEach((e) => { const t = tarjeta(der, e, false); t.size = new Size(140, 0); });
}

// Grande: "Inicio 2"
function grande(w, lista) {
  const cab = w.addStack();
  txt(cab, "PRÓXIMOS 7 DÍAS", Font.boldSystemFont(11), C.suave);
  cab.addSpacer();
  const hoy = dia0(new Date());
  const fin = new Date(hoy); fin.setDate(fin.getDate() + 6);
  txt(cab, `${hoy.getDate()} – ${fin.getDate()} ${MESES[fin.getMonth()]}`, Font.systemFont(11), C.suave);
  w.addSpacer(8);

  const semana = w.addStack(); semana.spacing = 4;
  for (let i = 0; i < 7; i++) {
    const d = new Date(hoy); d.setDate(d.getDate() + i);
    const s = iso(d);
    const esHoy = i === 0;
    const celda = semana.addStack(); celda.layoutVertically(); celda.size = new Size(42, 54);
    celda.cornerRadius = 12; celda.backgroundColor = esHoy ? C.hoyFondo : C.tarjeta; celda.centerAlignContent(); celda.url = urlDia(s);
    const col = esHoy ? C.hoyTexto : C.texto;
    const l1 = celda.addStack(); l1.addSpacer(); txt(l1, DIAS[d.getDay()], Font.semiboldSystemFont(8), esHoy ? C.hoyTexto : C.suave); l1.addSpacer();
    const l2 = celda.addStack(); l2.addSpacer(); txt(l2, String(d.getDate()), Font.boldSystemFont(14), col); l2.addSpacer();
    const puntos = celda.addStack(); puntos.addSpacer(); puntos.spacing = 2;
    lista.filter((e) => e.fecha === s).slice(0, 4).forEach((e) => {
      const p = puntos.addStack(); p.size = new Size(5, 5); p.cornerRadius = 2.5; p.backgroundColor = tipoDe(e).marca;
    });
    puntos.addSpacer();
  }
  w.addSpacer(10);

  sinEstudio(lista).slice(0, 5).forEach((e, i) => {
    if (i) w.addSpacer(6);
    const f = w.addStack(); f.centerAlignContent(); f.backgroundColor = C.tarjeta; f.cornerRadius = 12; f.setPadding(7, 8, 7, 10); f.url = urlDia(e.fecha);
    const barra = f.addStack(); barra.size = new Size(4, 26); barra.cornerRadius = 2; barra.backgroundColor = tipoDe(e).marca;
    f.addSpacer(8);
    const t = f.addStack(); t.layoutVertically();
    txt(t, e.titulo, Font.boldSystemFont(12), C.texto);
    txt(t, `${tipoDe(e).etiqueta} · ${e.asignatura} · ${cuando(e)}`, Font.systemFont(10), C.suave);
    f.addSpacer();
  });
}

// Pequeño
function pequeño(w, lista) {
  const e = sinEstudio(lista)[0] || lista[0];
  const tp = tipoDe(e);
  txt(w, `${tp.etiqueta}`, Font.boldSystemFont(10), tp.marca);
  w.addSpacer(4);
  txt(w, cuenta(e), Font.heavySystemFont(34), C.texto);
  w.addSpacer(4);
  txt(w, e.titulo, Font.boldSystemFont(13), C.texto, 2);
  txt(w, `${e.asignatura} · ${cuando(e)}`, Font.systemFont(10), C.suave, 2);
}

// Anillo de progreso para el círculo de la pantalla de bloqueo
function progreso(e) {
  const n = diasHasta(e);
  if (n <= 0) return 1;
  const ventana = e.tipo === "EXAMEN" ? 60 : 14;
  return Math.max(0.04, 1 - n / ventana);
}
function anillo(p) {
  const tam = 120, grosor = 10;
  const dc = new DrawContext(); dc.size = new Size(tam, tam); dc.opaque = false; dc.respectScreenScale = true;
  dc.setLineWidth(grosor);
  dc.setStrokeColor(new Color("#FFFFFF", 0.3));
  dc.strokeEllipse(new Rect(grosor / 2, grosor / 2, tam - grosor, tam - grosor));
  const c = tam / 2, r = c - grosor / 2, pasos = Math.max(2, Math.round(90 * p)), pts = [];
  for (let i = 0; i <= pasos; i++) {
    const a = -Math.PI / 2 + 2 * Math.PI * p * i / pasos;
    pts.push(new Point(c + r * Math.cos(a), c + r * Math.sin(a)));
  }
  const path = new Path(); path.addLines(pts);
  dc.addPath(path); dc.setStrokeColor(Color.white()); dc.setLineWidth(grosor); dc.strokePath();
  return dc.getImage();
}
const ABREV = { "Resistencia": "resist.", "Innovación": "innov.", "Fluidomecánica": "fluido", "Materiales": "mater.", "Ingeniería de Materiales": "mater.", "Ergonomía": "ergo.", "Producto": "product.", "Ingeniería de Producto": "product.", "Electrotecnia": "electro" };
const corto = (e) => (e.tipo === "EXAMEN" ? "examen" : (ABREV[e.asignatura] || e.asignatura.split(" ")[0].toLowerCase().slice(0, 8)));

// ---------- pantalla de detalle (se abre al pulsar el widget) ----------
async function vistaApp(lista, diaInicial) {
  const tabla = new UITable();
  tabla.showSeparators = true;
  const hoy = dia0(new Date());
  let dia = diaInicial || iso(hoy);
  const pintar = () => {
    tabla.removeAllRows();
    const cab = new UITableRow(); cab.isHeader = true; cab.addText("Próximos 7 días"); tabla.addRow(cab);
    for (let i = 0; i < 7; i++) {
      const d = new Date(hoy); d.setDate(d.getDate() + i);
      const s = iso(d), n = lista.filter((e) => e.fecha === s).length;
      const f = new UITableRow(); f.height = 46;
      f.addText(`${s === dia ? "▸ " : ""}${DIAS[d.getDay()]} ${d.getDate()} ${MESES[d.getMonth()]}`, n ? `${n} ${n === 1 ? "tarea" : "tareas"}` : "Nada");
      f.onSelect = () => { dia = s; pintar(); tabla.reload(); };
      tabla.addRow(f);
    }
    const dd = fechaDe(dia);
    const h2 = new UITableRow(); h2.isHeader = true; h2.addText(`${DIAS[dd.getDay()]} ${dd.getDate()} ${MESES[dd.getMonth()]}`); tabla.addRow(h2);
    const delDia = lista.filter((e) => e.fecha === dia);
    if (!delDia.length) { const v = new UITableRow(); v.addText("Nada este día"); tabla.addRow(v); }
    delDia.forEach((e) => {
      const f = new UITableRow(); f.height = 54;
      f.addText(`${tipoDe(e).etiqueta} · ${e.asignatura}`, `${e.titulo} · ${e.hora || "todo el día"}`);
      tabla.addRow(f);
      const t = detalleTxt(e);
      if (t) { const r = new UITableRow(); r.height = 24 + 18 * t.split("\n").length; r.addText(t); tabla.addRow(r); }
    });
    const h3 = new UITableRow(); h3.isHeader = true; h3.addText("Más adelante"); tabla.addRow(h3);
    lista.filter((e) => diasHasta(e) >= 7).slice(0, 12).forEach((e) => {
      const f = new UITableRow(); f.height = 50;
      f.addText(`${tipoDe(e).etiqueta} · ${e.asignatura} · ${cuando(e)}`, e.titulo);
      f.onSelect = () => { dia = e.fecha; pintar(); tabla.reload(); };
      tabla.addRow(f);
    });
  };
  pintar();
  await tabla.present(false);
}

// Un día entero con detalle (para la pila de widgets)
function porDia(w, lista, n, fam) {
  const hoy = dia0(new Date());
  const d = new Date(hoy); d.setDate(d.getDate() + n);
  const s = iso(d);
  const tareas = lista.filter((e) => e.fecha === s);
  const cab = w.addStack(); cab.centerAlignContent();
  txt(cab, `${DIAS[d.getDay()].toLowerCase()} ${d.getDate()} ${MESES[d.getMonth()]}`, Font.heavySystemFont(18), C.texto);
  cab.addSpacer();
  for (let i = 0; i < 7; i++) {
    const p = cab.addStack(); p.size = new Size(i === n ? 14 : 6, 6); p.cornerRadius = 3;
    p.backgroundColor = i === n ? C.texto : C.suave;
    if (i < 6) cab.addSpacer(3);
  }
  w.addSpacer(8);
  const max = fam === "small" ? 1 : fam === "medium" ? 2 : 5;
  if (!tareas.length) { txt(w, n === 0 ? "Nada más hoy" : "Nada este día", Font.mediumSystemFont(14), C.suave); return; }
  tareas.slice(0, max).forEach((e, i) => {
    if (i) w.addSpacer(6);
    const tp = tipoDe(e);
    const c = w.addStack(); c.layoutVertically(); c.backgroundColor = tp.tinte; c.cornerRadius = 14; c.setPadding(8, 10, 8, 10);
    txt(c, `${tp.etiqueta} · ${e.asignatura.toUpperCase()} · ${e.hora || "todo el día"}`, Font.boldSystemFont(9), tp.marca);
    txt(c, e.titulo, Font.boldSystemFont(13), C.texto, 2);
    if (fam !== "small") detalleTxt(e).split("\n").forEach((l) => txt(c, l, Font.systemFont(10), C.suave, 2));
  });
  if (tareas.length > max) { w.addSpacer(4); txt(w, `+${tareas.length - max} más`, Font.mediumSystemFont(11), C.suave); }
}

// ---------- widget ----------
async function crear() {
  const fam = config.widgetFamily || "large";
  const w = new ListWidget();
  w.refreshAfterDate = new Date(Date.now() + 30 * 6e4);
  const datos = await cargar();
  const lista = datos ? pendientes(datos) : [];
  if (lista[0]) w.url = urlDia(lista[0].fecha);

  const mDia = /^d([0-6])$/.exec((args.widgetParameter || "").trim());
  if (mDia && !fam.startsWith("accessory")) {
    w.backgroundColor = C.fondo;
    w.setPadding(14, 14, 14, 14);
    w.url = "calshow:";
    if (!datos) txt(w, "No puedo leer el calendario. Revisa la conexión.", Font.mediumSystemFont(13), C.texto, 3);
    else porDia(w, lista, parseInt(mDia[1], 10), fam);
    w.addSpacer();
    return w;
  }
  if (fam === "accessoryCircular") {
    w.addAccessoryWidgetBackground = true;
    const i = Math.min(4, Math.max(1, parseInt(args.widgetParameter || "1", 10) || 1)) - 1;
    const e = sinEstudio(lista)[i];
    if (e) w.url = urlDia(e.fecha);
    if (!e) { txt(w, "—", Font.boldSystemFont(16), Color.white()); return w; }
    w.backgroundImage = anillo(progreso(e));
    const a = w.addStack(); a.addSpacer(); txt(a, cuenta(e), Font.heavySystemFont(14), Color.white()); a.addSpacer();
    const b = w.addStack(); b.addSpacer(); txt(b, corto(e), Font.semiboldSystemFont(8), Color.white()); b.addSpacer();
    return w;
  }
  if (fam === "accessoryRectangular") {
    const e = sinEstudio(lista)[0];
    if (!e) { txt(w, "Nada pendiente", Font.boldSystemFont(13), Color.white()); return w; }
    txt(w, `${tipoDe(e).etiqueta} · ${cuando(e).toUpperCase()}`, Font.boldSystemFont(10), Color.white());
    txt(w, e.titulo, Font.boldSystemFont(14), Color.white());
    txt(w, e.asignatura, Font.systemFont(12), Color.white());
    return w;
  }
  if (fam === "accessoryInline") {
    const e = sinEstudio(lista)[0];
    txt(w, e ? `${e.titulo} · ${cuando(e)}` : "Nada pendiente", Font.systemFont(12), Color.white());
    return w;
  }

  w.backgroundColor = C.fondo;
  w.setPadding(14, 14, 14, 14);
  if (!datos) { txt(w, "No puedo leer el calendario. Revisa la conexión.", Font.mediumSystemFont(13), C.texto, 3); return w; }
  if (!lista.length) { txt(w, "Nada pendiente.", Font.mediumSystemFont(14), C.texto); return w; }
  if (fam === "small") pequeño(w, lista);
  else if (fam === "medium") mediano(w, lista);
  else grande(w, lista);
  w.addSpacer();
  return w;
}

if (config.runsInWidget || config.runsInAccessoryWidget) {
  Script.setWidget(await crear());
} else {
  const datos = await cargar();
  const lista = datos ? pendientes(datos) : [];
  const q = args.queryParameters || {};
  if (!lista.length) { const a = new Alert(); a.title = "Ibon Calendar"; a.message = "No puedo leer el calendario o no hay nada pendiente."; await a.present(); }
  else await vistaApp(lista, q.dia);
}
Script.complete();
