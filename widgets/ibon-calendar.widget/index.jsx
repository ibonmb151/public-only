// Ibon Calendar · widget de escritorio para Übersicht (macOS)
// Muestra "Siguientes", los próximos 7 días con un punto por tarea
// y, al pulsar un día, el detalle de lo que hay ese día.
//
// Instalación: copia la carpeta "ibon-calendar.widget" en la carpeta de widgets de Übersicht
// y pega abajo, en DATA_URL, la dirección del archivo widgets/ibon-calendar.json del repositorio público
// (la misma que la del .ics, añadiendo la carpeta widgets/ y cambiando .ics por .json).

const DATA_URL = "https://raw.githubusercontent.com/ibonmb151/public-only/main/widgets/ibon-calendar.json";

export const command = `curl -s --max-time 10 "${DATA_URL}"`;
export const refreshFrequency = 30 * 60 * 1000; // cada 30 minutos

export const initialState = { output: "", dia: null, abierta: null };

export const updateState = (event, prev) => {
  if (event.type === "ELEGIR_DIA") return { ...prev, dia: event.dia === prev.dia ? null : event.dia, abierta: null };
  if (event.type === "ABRIR_TAREA") return { ...prev, abierta: event.clave === prev.abierta ? null : event.clave };
  if (event.output !== undefined) return { ...prev, output: event.output, error: event.error };
  return prev;
};

// Posición en el escritorio: a la izquierda, debajo de la barra de menús.
export const className = `
  left: 40px;
  top: 52px;
  width: 960px;
  font-family: "Plus Jakarta Sans", -apple-system, system-ui, sans-serif;
  color: #fff;
  -webkit-font-smoothing: antialiased;
`;

const COLOR = {
  ENTREGA: { fondo: "rgba(150,205,240,.22)", texto: "#bfe3f7", punto: "#9fd8f5" },
  EXAMEN: { fondo: "rgba(255,150,130,.24)", texto: "#ffc4b8", punto: "#ff9a8a" },
  "EXPOSICIÓN": { fondo: "rgba(190,150,240,.22)", texto: "#dcc7ff", punto: "#c7a6ff" },
  VISITA: { fondo: "rgba(150,230,210,.2)", texto: "#c4f5e6", punto: "#9fe8d2" },
  ESTUDIO: { fondo: "rgba(255,215,130,.22)", texto: "#ffe2a8", punto: "#ffd27a" },
  HITO: { fondo: "rgba(255,255,255,.12)", texto: "#e6e6ee", punto: "#ffffff" },
};
const ORDEN_GRUPO = (a, b) => a.localeCompare(b);
const DIAS = ["DOM", "LUN", "MAR", "MIÉ", "JUE", "VIE", "SÁB"];
const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const dia0 = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
const fechaDe = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
const diasHasta = (s) => Math.round((fechaDe(s) - dia0(new Date())) / 864e5);
const cuando = (e) => {
  const n = diasHasta(e.fecha);
  const h = e.hora ? ` · ${e.hora}` : "";
  if (n === 0) return `hoy${h}`;
  if (n === 1) return `mañana${h}`;
  const d = fechaDe(e.fecha);
  return `${DIAS[d.getDay()].toLowerCase()} ${d.getDate()} ${MESES[d.getMonth()]}${h}`;
};
const cuenta = (e) => { const n = diasHasta(e.fecha); return n <= 0 ? "Hoy" : n === 1 ? "1 día" : `${n} días`; };

const panel = {
  borderRadius: 26,
  background: "rgba(24,22,40,.42)",
  border: "1px solid rgba(255,255,255,.2)",
  boxShadow: "inset 0 1px 0 rgba(255,255,255,.16), 0 18px 40px rgba(0,0,0,.25)",
  WebkitBackdropFilter: "saturate(160%) blur(28px)",
  backdropFilter: "saturate(160%) blur(28px)",
  padding: "18px 20px",
  boxSizing: "border-box",
};
const etiqueta = { fontSize: 10, fontWeight: 800, letterSpacing: ".08em" };

const Detalle = ({ e }) => {
  const filas = [];
  if (e.tipo === "ENTREGA" && e.entregables) filas.push(["Qué se entrega", e.entregables]);
  if (e.tipo === "EXAMEN") {
    filas.push(["Temas", e.temas || "Por confirmar"]);
    filas.push(["Duración", e.duracion || "Por confirmar"]);
  }
  if (e.tipo === "EXPOSICIÓN") filas.push(["Presentación en", e.app || "Por confirmar"]);
  return (
    <div style={{ marginTop: 6, display: "flex", flexDirection: "column", gap: 3 }}>
      {filas.map(([k, v]) => (
        <div key={k} style={{ fontSize: 11, opacity: 0.85 }}><b>{k}:</b> {v}</div>
      ))}
    </div>
  );
};

const Tarjeta = ({ e, grande }) => {
  const c = COLOR[e.tipo] || COLOR.ENTREGA;
  return (
    <div style={{ borderRadius: grande ? 18 : 16, background: c.fondo, padding: grande ? "14px 16px" : "10px 12px" }}>
      <div style={{ ...etiqueta, color: c.texto }}>{e.tipo} · {e.asignatura.toUpperCase()}</div>
      {grande && <div style={{ fontSize: 44, fontWeight: 800, lineHeight: 1, marginTop: 4 }}>{cuenta(e)}</div>}
      <div style={{ fontSize: grande ? 16 : 13, fontWeight: 700, marginTop: 4 }}>{e.titulo}</div>
      <div style={{ fontSize: 11, opacity: 0.75 }}>{cuando(e)}</div>
      <Detalle e={e} />
    </div>
  );
};

// Fila compacta: tipo, título y hora en una línea. Al pulsarla se despliega el detalle.
const Fila = ({ e, abierta, alPulsar }) => {
  const c = COLOR[e.tipo] || COLOR.ENTREGA;
  return (
    <div onClick={alPulsar} style={{ cursor: "pointer", borderRadius: 12, background: c.fondo, padding: "8px 10px" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <span style={{ ...etiqueta, fontSize: 9, color: c.texto, flexShrink: 0 }}>{e.tipo}</span>
        <span style={{ fontSize: 13, fontWeight: 700, flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{e.titulo}</span>
        <span style={{ fontSize: 11, opacity: 0.75, flexShrink: 0 }}>{e.hora || "todo el día"}</span>
        <span style={{ fontSize: 11, opacity: 0.6, flexShrink: 0 }}>{abierta ? "▴" : "▾"}</span>
      </div>
      {abierta && (
        <div>
          <div style={{ fontSize: 11, opacity: 0.75, marginTop: 4 }}>{e.asignatura}</div>
          <Detalle e={e} />
        </div>
      )}
    </div>
  );
};

export const render = ({ output, error, dia, abierta }, dispatch) => {
  let datos = [];
  try { datos = JSON.parse(output || "[]"); } catch (err) { datos = null; }

  const fuente = <style>{`@import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;600;700;800&display=swap');`}</style>;

  if (!datos || error) {
    return (
      <div style={panel}>{fuente}
        <div style={{ fontWeight: 700 }}>No puedo leer el calendario</div>
        <div style={{ fontSize: 12, opacity: 0.8, marginTop: 4 }}>Revisa la dirección en DATA_URL y la conexión a internet.</div>
      </div>
    );
  }

  const hoy = dia0(new Date());
  const proximas = datos.filter((e) => fechaDe(e.fecha) >= hoy).sort((a, b) => (a.fecha + (a.hora || "99")).localeCompare(b.fecha + (b.hora || "99")));
  const siete = Array.from({ length: 7 }, (_, i) => { const d = new Date(hoy); d.setDate(d.getDate() + i); return d; });
  const deDia = (s) => proximas.filter((e) => e.fecha === s);
  const siguienteExamen = proximas.find((e) => e.tipo === "EXAMEN");
  const [primera, segunda] = proximas.filter((e) => e.tipo !== "EXAMEN" && e.tipo !== "HITO" && e.tipo !== "ESTUDIO");

  // Plan macro: todo lo que queda, agrupado por asignatura (hasta el 31/1 para incluir los exámenes).
  const hasta = "2027-01-31";
  const grupos = {};
  proximas.filter((e) => e.fecha <= hasta && e.tipo !== "ESTUDIO").forEach((e) => { (grupos[e.asignatura] = grupos[e.asignatura] || []).push(e); });
  const listaGrupos = Object.entries(grupos).sort((a, b) => {
    if (a[0] === "Todas") return 1;
    if (b[0] === "Todas") return -1;
    return (a[1][0].fecha + (a[1][0].hora || "")).localeCompare(b[1][0].fecha + (b[1][0].hora || ""));
  });
  const corta = (e) => {
    const d = fechaDe(e.fecha);
    const f = `${d.getDate()} ${MESES[d.getMonth()]}`;
    const rango = e.fecha_fin ? ` – ${fechaDe(e.fecha_fin).getDate()} ${MESES[fechaDe(e.fecha_fin).getMonth()]}` : "";
    return `${f}${rango}${e.hora ? " · " + e.hora : ""}`;
  };
  const macro = (
    <div style={panel}>
      <div style={{ ...etiqueta, fontSize: 11, opacity: 0.75 }}>PLAN HASTA EL 31 DE ENERO · POR ASIGNATURA</div>
      <div style={{ maxHeight: 640, overflowY: "auto", marginTop: 10, display: "flex", flexDirection: "column", gap: 12, paddingRight: 4 }}>
        {listaGrupos.length ? listaGrupos.map(([asig, items]) => (
          <div key={asig}>
            <div style={{ fontSize: 13, fontWeight: 800, marginBottom: 4 }}>{asig} <span style={{ fontSize: 11, fontWeight: 600, opacity: 0.6 }}>· {items.length}</span></div>
            {items.map((e, i) => (
              <div key={i} style={{ display: "flex", gap: 8, alignItems: "baseline", fontSize: 12, padding: "3px 0" }}>
                <span style={{ ...etiqueta, fontSize: 9, color: (COLOR[e.tipo] || COLOR.ENTREGA).texto, flexShrink: 0, width: 66 }}>{e.tipo}</span>
                <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{e.titulo}</span>
                <span style={{ opacity: 0.75, flexShrink: 0 }}>{corta(e)}</span>
              </div>
            ))}
          </div>
        )) : <div style={{ fontSize: 12, opacity: 0.75 }}>Nada pendiente.</div>}
      </div>
    </div>
  );

  return (
    <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
      {fuente}
      <div style={{ width: 500, flexShrink: 0, display: "flex", flexDirection: "column", gap: 12 }}>
      <div style={panel}>
        <div style={{ ...etiqueta, fontSize: 11, opacity: 0.75 }}>SIGUIENTES</div>
        <div style={{ display: "flex", gap: 10, marginTop: 10 }}>
          <div style={{ flex: 1.4, minWidth: 0 }}>{primera ? <Tarjeta e={primera} grande /> : <div>Nada pendiente.</div>}</div>
          <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 10 }}>
            {segunda && <Tarjeta e={segunda} />}
            {siguienteExamen && <Tarjeta e={siguienteExamen} />}
          </div>
        </div>
      </div>

      <div style={{ ...panel, background: "rgba(24,22,40,.32)", padding: "14px 16px" }}>
        <div style={{ ...etiqueta, fontSize: 11, opacity: 0.75, marginBottom: 8 }}>PRÓXIMOS 7 DÍAS · PULSA UN DÍA</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 6, textAlign: "center" }}>
          {siete.map((d) => {
            const s = iso(d);
            const tareas = deDia(s);
            const activo = dia === s;
            const esHoy = s === iso(hoy);
            return (
              <button
                key={s}
                onClick={() => dispatch({ type: "ELEGIR_DIA", dia: s })}
                style={{
                  cursor: "pointer", border: "none", borderRadius: 12, padding: "7px 0", font: "inherit",
                  background: activo ? "rgba(255,255,255,.9)" : esHoy ? "rgba(255,255,255,.22)" : "rgba(255,255,255,.08)",
                  color: activo ? "#1d1d2b" : "#fff",
                }}
              >
                <div style={{ fontSize: 9, fontWeight: 700, opacity: 0.65 }}>{DIAS[d.getDay()]}</div>
                <div style={{ fontSize: 15, fontWeight: 800 }}>{d.getDate()}</div>
                <div style={{ display: "flex", gap: 2, justifyContent: "center", marginTop: 3, height: 5 }}>
                  {tareas.map((t, i) => <i key={i} style={{ width: 5, height: 5, borderRadius: "50%", background: (COLOR[t.tipo] || COLOR.ENTREGA).punto }} />)}
                </div>
              </button>
            );
          })}
        </div>

        {dia && (
          <div style={{ marginTop: 12, display: "flex", flexDirection: "column", gap: 8 }}>
            <div style={{ fontSize: 12, fontWeight: 700, opacity: 0.85 }}>
              {(() => { const d = fechaDe(dia); return `${DIAS[d.getDay()].toLowerCase()} ${d.getDate()} ${MESES[d.getMonth()]}`; })()}
            </div>
            <div style={{ maxHeight: 260, overflowY: "auto", display: "flex", flexDirection: "column", gap: 6, paddingRight: 2 }}>
              {deDia(dia).length
                ? deDia(dia).map((e, i) => {
                    const clave = `${dia}-${i}`;
                    return <Fila key={clave} e={e} abierta={abierta === clave} alPulsar={() => dispatch({ type: "ABRIR_TAREA", clave })} />;
                  })
                : <div style={{ fontSize: 12, opacity: 0.75 }}>Nada este día.</div>}
            </div>
          </div>
        )}
      </div>
      </div>
      <div style={{ width: 448, flexShrink: 0 }}>{macro}</div>
    </div>
  );
};
