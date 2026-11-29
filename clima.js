// Clima VIVE - funciones compartidas por recuadro.html e index.html
// Lee clima.json (lo genera solo la tarea de GitHub con datos del SMN).

const CLIMA = (() => {
  const ICONOS = {
    soleado:   { i: "ti-sun",         c: "#FFC233", txt: "soleado" },
    noche:     { i: "ti-moon",        c: "#d9d9ff", txt: "despejado" },
    nublado:   { i: "ti-cloud",       c: "#cfcfcf", txt: "nublado" },
    lloviznas: { i: "ti-cloud-rain",  c: "#9fc4ff", txt: "lloviznas" },
    lluvia:    { i: "ti-cloud-rain",  c: "#9fc4ff", txt: "lluvias" },
    tormenta:  { i: "ti-cloud-storm", c: "#9fc4ff", txt: "lluvias fuertes" },
  };
  const CORTO = { lunes: "LUN", martes: "MAR", "miércoles": "MIÉ", jueves: "JUE", viernes: "VIE", "sábado": "SÁB", domingo: "DOM" };

  async function cargar() {
    const r = await fetch("clima.json?v=" + Date.now(), { cache: "no-store" });
    if (!r.ok) throw new Error("sin datos");
    return r.json();
  }

  function fechaLocal(d = new Date()) {
    const p = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:00`;
  }

  // Hora del pronóstico más cercana a "ahora" (hora de Argentina)
  function horaActual(datos) {
    const ahoraAR = new Date(new Date().toLocaleString("en-US", { timeZone: "America/Argentina/Buenos_Aires" }));
    const clave = fechaLocal(ahoraAR);
    const hs = datos.horas.filter((h) => h.temp !== undefined);
    let mejor = hs[0];
    for (const h of hs) if (h.t <= clave) mejor = h;
    return mejor;
  }

  function diasVigentes(datos) {
    const hoy = fechaLocal(new Date(new Date().toLocaleString("en-US", { timeZone: "America/Argentina/Buenos_Aires" }))).slice(0, 10);
    return datos.dias.filter((d) => d.fecha >= hoy);
  }

  function estadoHora(h) {
    const ll = h.lluvia || 0;
    if (ll >= 3) return "tormenta";
    if (ll >= 0.5) return "lluvia";
    if (ll >= 0.1) return "lloviznas";
    if (h.nubes !== undefined && (h.nubes <= 1 ? h.nubes * 100 : h.nubes) >= 70) return "nublado";
    const hr = +h.t.slice(11, 13);
    return hr >= 20 || hr < 7 ? "noche" : "soleado";
  }

  function icono(estado, tam = 22) {
    const x = ICONOS[estado] || ICONOS.soleado;
    return `<i class="ti ${x.i}" style="color:${x.c};font-size:${tam}px" aria-hidden="true"></i>`;
  }

  function corto(dia) { return CORTO[dia] || dia.slice(0, 3).toUpperCase(); }

  // Título concreto y clickeable según el pronóstico del día
  function titulo(d) {
    const DIA = d.dia.toUpperCase();
    if (d.estado === "tormenta") return `${DIA} CON LLUVIAS FUERTES EN LA CIUDAD`;
    if (d.estado === "lluvia") return d.max >= 28 ? `${DIA} DE CALOR Y LLUVIAS` : `${DIA} CON LLUVIAS EN LA CIUDAD`;
    if (d.estado === "lloviznas") return `${DIA} CON LLOVIZNAS Y ${d.max}° DE MÁXIMA`;
    if (d.estado === "nublado") return d.max >= 28 ? `${DIA} NUBLADO Y CALUROSO` : `${DIA} NUBLADO EN LA CIUDAD`;
    if (d.max >= 33) return `${DIA} DE MUCHO CALOR: ${d.max}° DE MÁXIMA`;
    if (d.max >= 28) return `${DIA} DE CALOR Y SOL`;
    if (d.max >= 22) return `${DIA} AGRADABLE Y CON SOL`;
    if (d.max >= 15) return `${DIA} FRESCO Y SOLEADO`;
    return `${DIA} FRÍO: ${d.min}° DE MÍNIMA`;
  }

  function sensacion(max) {
    if (max >= 33) return "de mucho calor";
    if (max >= 28) return "calurosa";
    if (max >= 22) return "agradable";
    if (max >= 15) return "fresca";
    return "fría";
  }

  // Descripción breve, armada sin IA
  function descripcion(d, siguiente) {
    const b = (t) => `<b>${t}</b>`;
    let txt;
    if (d.estado === "soleado") txt = `Jornada ${sensacion(d.max)} y sin lluvias.`;
    else if (d.estado === "nublado") txt = `Jornada ${sensacion(d.max)} con cielo mayormente cubierto.`;
    else if (d.estado === "lloviznas") txt = `Jornada ${sensacion(d.max)} con algunas lloviznas aisladas.`;
    else txt = `Se esperan ${d.estado === "tormenta" ? "lluvias fuertes" : "lluvias"}, con unos ${b(Math.round(d.lluvia) + " mm")} acumulados.`;
    txt += ` La mínima será de ${b(d.min + "°")} y la máxima de ${b(d.max + "°")}.`;
    if (d.viento_max && d.viento_max >= 35) txt += ` Habrá ráfagas de hasta ${b(d.viento_max + " km/h")}.`;
    if (siguiente) {
      const dif = siguiente.max - d.max;
      const cuando = siguiente.dia.charAt(0).toUpperCase() + siguiente.dia.slice(1);
      if (dif >= 4) txt += ` ${cuando} sube la temperatura: máxima de ${siguiente.max}°.`;
      else if (dif <= -4) txt += ` ${cuando} baja la temperatura: máxima de ${siguiente.max}°.`;
      else if (siguiente.estado === "lluvia" || siguiente.estado === "tormenta") txt += ` ${cuando} llegan las lluvias.`;
    }
    return txt;
  }

  function horaTexto(iso) { return iso.slice(11, 16) + " h"; }

  return { cargar, horaActual, diasVigentes, estadoHora, icono, corto, titulo, descripcion, horaTexto, ICONOS };
})();
