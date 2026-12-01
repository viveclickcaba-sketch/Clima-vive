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

// ------------------------------------------------------------------
// Herramientas para la redacción: placa PNG y nota del clima
// ------------------------------------------------------------------
Object.assign(CLIMA, (() => {
  const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
  const PUNTOS = ["norte", "noreste", "este", "sureste", "sur", "suroeste", "oeste", "noroeste"];

  const horasDe = (datos, fecha) => datos.horas.filter(h => h.t.startsWith(fecha) && h.temp !== undefined);
  const enHora = (hs, hr) => hs.find(h => +h.t.slice(11, 13) === hr) || hs[Math.floor(hs.length / 2)];
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const mm = (v) => (v < 10 ? (Math.round(v * 10) / 10).toString().replace(".", ",") : Math.round(v)) + " mm";
  function fechaLarga(d) { const [y, m, dd] = d.fecha.split("-"); return `${d.dia} ${+dd} de ${MESES[+m - 1]}`; }
  function fechaCorta(d) { const [, m, dd] = d.fecha.split("-"); return `${cap(d.dia)} ${dd}/${m}`; }

  // Datos de la tarde (15 h), el momento más representativo del día
  function resumen(datos, d) {
    const hs = horasDe(datos, d.fecha);
    const t = enHora(hs, 15) || {};
    return { hs, hum: t.hum !== undefined ? Math.round(t.hum) : null, viento: t.viento !== undefined ? Math.round(t.viento) : null, dir: t.dir };
  }

  // ---------------- dibujos de íconos para la placa
  function nube(ctx, cx, cy, s, color) {
    ctx.fillStyle = color;
    [[-0.45, 0.1, 0.38], [0.05, -0.15, 0.5], [0.5, 0.12, 0.36]].forEach(([x, y, r]) => {
      ctx.beginPath(); ctx.arc(cx + x * s, cy + y * s, r * s, 0, Math.PI * 2); ctx.fill();
    });
    ctx.fillRect(cx - 0.45 * s, cy + 0.1 * s, 0.95 * s, 0.38 * s);
  }
  function gotas(ctx, cx, cy, s, color, n = 3) {
    ctx.strokeStyle = color; ctx.lineWidth = s * 0.1; ctx.lineCap = "round";
    for (let i = 0; i < n; i++) {
      const x = cx + (i - (n - 1) / 2) * s * 0.38;
      ctx.beginPath(); ctx.moveTo(x, cy); ctx.lineTo(x - s * 0.1, cy + s * 0.3); ctx.stroke();
    }
  }
  function sol(ctx, cx, cy, r) {
    ctx.fillStyle = "#FFA92E"; ctx.strokeStyle = "#FFA92E"; ctx.lineCap = "round"; ctx.lineWidth = r * 0.12;
    ctx.beginPath(); ctx.arc(cx, cy, r * 0.5, 0, Math.PI * 2); ctx.fill();
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4;
      ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * r * 0.7, cy + Math.sin(a) * r * 0.7);
      ctx.lineTo(cx + Math.cos(a) * r * 0.97, cy + Math.sin(a) * r * 0.97); ctx.stroke();
    }
  }
  function luna(ctx, cx, cy, r) {
    const c = document.createElement("canvas"); c.width = c.height = Math.ceil(r * 2.2);
    const k = c.getContext("2d"), m = c.width / 2;
    k.fillStyle = "#F1EDD5"; k.beginPath(); k.arc(m, m, r * 0.72, 0, Math.PI * 2); k.fill();
    k.globalCompositeOperation = "destination-out";
    k.beginPath(); k.arc(m + r * 0.38, m - r * 0.25, r * 0.6, 0, Math.PI * 2); k.fill();
    ctx.drawImage(c, cx - m, cy - m);
  }
  function rayo(ctx, cx, cy, s) {
    ctx.fillStyle = "#FFD23F"; ctx.beginPath();
    ctx.moveTo(cx + 0.05 * s, cy); ctx.lineTo(cx - 0.22 * s, cy + 0.42 * s); ctx.lineTo(cx - 0.02 * s, cy + 0.42 * s);
    ctx.lineTo(cx - 0.15 * s, cy + 0.8 * s); ctx.lineTo(cx + 0.25 * s, cy + 0.3 * s); ctx.lineTo(cx + 0.04 * s, cy + 0.3 * s);
    ctx.lineTo(cx + 0.2 * s, cy); ctx.closePath(); ctx.fill();
  }
  function iconoGrande(ctx, estado, cx, cy, r) {
    if (estado === "soleado") return sol(ctx, cx, cy, r);
    if (estado === "noche") return luna(ctx, cx, cy, r);
    if (estado === "nublado") { sol(ctx, cx + r * 0.3, cy - r * 0.3, r * 0.6); return nube(ctx, cx - r * 0.1, cy + r * 0.05, r * 0.85, "#E9EDF2"); }
    nube(ctx, cx, cy - r * 0.2, r * 0.85, "#E9EDF2");
    if (estado === "tormenta") { gotas(ctx, cx - r * 0.35, cy + r * 0.45, r * 0.8, "#7FB2FF", 2); return rayo(ctx, cx + r * 0.25, cy + r * 0.25, r * 0.8); }
    gotas(ctx, cx, cy + r * 0.45, r * 0.8, "#7FB2FF", estado === "lloviznas" ? 2 : 3);
  }
  function iconoLluvia(ctx, cx, cy, s) { nube(ctx, cx, cy - s * 0.2, s * 0.8, "#fff"); gotas(ctx, cx, cy + s * 0.4, s * 0.8, "#fff"); }
  function iconoGota(ctx, cx, cy, s) {
    ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.moveTo(cx, cy - s * 0.6);
    ctx.bezierCurveTo(cx + s * 0.5, cy - s * 0.05, cx + s * 0.5, cy + s * 0.5, cx, cy + s * 0.5);
    ctx.bezierCurveTo(cx - s * 0.5, cy + s * 0.5, cx - s * 0.5, cy - s * 0.05, cx, cy - s * 0.6); ctx.fill();
  }
  function iconoViento(ctx, cx, cy, s) {
    ctx.strokeStyle = "#fff"; ctx.lineWidth = s * 0.1; ctx.lineCap = "round";
    [[-0.3, 0.9, 0.22], [0, 1.1, 0.26], [0.3, 0.7, 0.18]].forEach(([y, l, r]) => {
      const x0 = cx - s * 0.55, x1 = x0 + s * l * 0.85, yy = cy + y * s;
      ctx.beginPath(); ctx.moveTo(x0, yy); ctx.lineTo(x1, yy);
      ctx.arc(x1, yy - r * s, r * s, Math.PI / 2, -Math.PI / 2 * 0.2, true); ctx.stroke();
    });
  }
  function rectRedondo(ctx, x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }

  let logoProm = null;
  function cargarLogo() {
    if (!logoProm) logoProm = new Promise(res => {
      const im = new Image();
      im.onload = () => res(im); im.onerror = () => res(null);
      im.src = "logo-vive-caba.png";
    });
    return logoProm;
  }

  // ---------------- valores sugeridos para la placa (editables en la página)
  const ESTADO_TXT = { soleado: "soleado", noche: "despejado", nublado: "nublado", lloviznas: "lloviznas", lluvia: "lluvias", tormenta: "tormentas" };
  function estadoFranja(hs, deNoche) {
    const ll = hs.reduce((s, h) => s + (h.lluvia || 0), 0);
    if (ll >= 10) return "tormenta";
    if (ll >= 1) return "lluvia";
    if (ll >= 0.2) return "lloviznas";
    const nb = hs.filter(h => h.nubes !== undefined).map(h => (h.nubes <= 1 ? h.nubes * 100 : h.nubes));
    if (nb.length && nb.reduce((s, x) => s + x, 0) / nb.length >= 70) return "nublado";
    return deNoche ? "noche" : "soleado";
  }
  function valoresPlaca(datos, d) {
    const hs = horasDe(datos, d.fecha), fr = franjas(hs);
    const rango = (x) => x.length ? [Math.round(Math.min(...x.map(h => h.temp))), Math.round(Math.max(...x.map(h => h.temp)))] : [d.min, d.max];
    const f = [["MAÑANA", fr.manana, false], ["TARDE", fr.tarde, false], ["NOCHE", fr.noche, true]].map(([n, x, noc]) => {
      const [a, b] = rango(x);
      return { n, estado: x.length ? estadoFranja(x, noc) : d.estado, a, b };
    });
    const horas = [9, 13, 17, 21].map(hr => {
      const h = hs.find(x => +x.t.slice(11, 13) === hr);
      return { h: hr, estado: h ? CLIMA.estadoHora(h) : (hr >= 20 ? "noche" : d.estado), temp: h ? Math.round(h.temp) : "" };
    });
    return { fecha: `${fechaCorta(d)} · CABA`, min: d.min, max: d.max, franjas: f, horas };
  }

  // ---------------- placa 1080 x 1920
  async function placa(canvas, v, foto) {
    await Promise.all(["800 80px Montserrat", "500 40px Montserrat"].map(f => document.fonts.load(f)));
    const W = 1080, H = 1920, F = "Montserrat, Arial, sans-serif";
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext("2d");
    const t = (txt, x, y, font, color = "#fff", align = "center") => { ctx.font = `${font} ${F}`; ctx.fillStyle = color; ctx.textAlign = align; ctx.fillText(txt, x, y); };

    // Fondo: foto a pantalla completa (recorte tipo "cover") o color liso
    ctx.fillStyle = "#1b2430"; ctx.fillRect(0, 0, W, H);
    if (foto) {
      const k = Math.max(W / foto.width, H / foto.height);
      ctx.drawImage(foto, (W - foto.width * k) / 2, (H - foto.height * k) / 2, foto.width * k, foto.height * k);
    }

    // Logo VIVE CABA (imagen logo-vive-caba.png; si no carga, se escribe "VIVE")
    ctx.textBaseline = "alphabetic";
    const logo = await cargarLogo();
    if (logo) {
      const lw = 190, lh = lw * logo.height / logo.width;
      ctx.drawImage(logo, (W - lw) / 2, 232 - lh, lw, lh);
    } else t("VIVE", W / 2, 175, "800 96px", "#FF0000");

    // Tarjeta oscura translúcida
    const cx = 70, cy = 280, cw = W - 140, ch = 1300;
    ctx.fillStyle = "rgba(10,10,10,0.62)"; rectRedondo(ctx, cx, cy, cw, ch, 56); ctx.fill();

    t("PRONÓSTICO", W / 2, cy + 140, "800 88px");
    t("DEL TIEMPO", W / 2, cy + 240, "800 88px");
    t(v.fecha, W / 2, cy + 325, "500 48px");

    // Mínima y máxima, del mismo tamaño
    const c1 = W / 2 - 235, c2 = W / 2 + 235;
    t("MÍNIMA", c1, cy + 440, "800 44px", "#cfcfcf");
    t("MÁXIMA", c2, cy + 440, "800 44px", "#cfcfcf");
    t(`${v.min}°`, c1, cy + 575, "800 140px");
    t(`${v.max}°`, c2, cy + 575, "800 140px", "#FF3B3B");
    ctx.fillStyle = "#FF0000"; ctx.fillRect(W / 2 - 4, cy + 395, 8, 200);

    ctx.fillStyle = "#FF0000"; ctx.fillRect(cx + 70, cy + 635, cw - 140, 8);

    // Mañana, tarde y noche
    v.franjas.forEach((f, i) => {
      const x = cx + cw * (i * 2 + 1) / 6;
      t(f.n, x, cy + 715, "800 44px");
      iconoGrande(ctx, f.estado, x, cy + 800, 62);
      t(`${f.a}°–${f.b}°`, x, cy + 915, "800 54px");
      t(ESTADO_TXT[f.estado] || f.estado, x, cy + 970, "500 40px", "#cfcfcf");
    });

    ctx.fillStyle = "rgba(255,255,255,0.25)"; ctx.fillRect(cx + 70, cy + 1015, cw - 140, 3);

    // 4 horarios en línea
    v.horas.forEach((h, i) => {
      const x = cx + cw * (i * 2 + 1) / 8;
      t(`${h.h} h`, x, cy + 1085, "500 44px", "#cfcfcf");
      iconoGrande(ctx, h.estado, x, cy + 1155, 48);
      t(h.temp === "" ? "–" : `${h.temp}°`, x, cy + 1255, "800 60px");
    });

    t("Fuente: SMN", W / 2, H - 70, "500 34px", "rgba(255,255,255,0.8)");
  }

  // ---------------- nota del clima
  function sensacion(max) {
    if (max >= 33) return "de mucho calor";
    if (max >= 28) return "calurosa";
    if (max >= 22) return "agradable";
    if (max >= 15) return "fresca";
    return "fría";
  }
  function adjTitulo(d) {
    if (d.estado === "tormenta") return "con lluvias fuertes";
    if (d.estado === "lluvia") return "con lluvias";
    if (d.estado === "lloviznas") return "con lloviznas";
    if (d.estado === "nublado") return "nublado";
    if (d.max >= 33) return "de mucho calor";
    if (d.max >= 28) return "caluroso";
    if (d.max >= 22) return "agradable";
    if (d.max >= 15) return "fresco";
    return "frío";
  }
  function franjas(hs) {
    const f = (a, b) => hs.filter(h => { const x = +h.t.slice(11, 13); return x >= a && x <= b; });
    return { manana: f(6, 11), tarde: f(12, 18), noche: f(19, 23) };
  }
  function estadoTexto(d) {
    if (d.estado === "tormenta") return `lluvias fuertes, con unos ${mm(d.lluvia)} acumulados`;
    if (d.estado === "lluvia") return `lluvias, con unos ${mm(d.lluvia)} acumulados`;
    if (d.estado === "lloviznas") return "algunas lloviznas aisladas";
    if (d.estado === "nublado") return `una jornada ${sensacion(d.max)} y nublada`;
    return `una jornada ${sensacion(d.max)} y sin lluvias`;
  }

  function frase1(d) {
    if (d.estado === "tormenta") return "se esperan lluvias fuertes";
    if (d.estado === "lluvia") return "se esperan lluvias";
    if (d.estado === "lloviznas") return `se espera una jornada ${sensacion(d.max)} con algunas lloviznas`;
    if (d.estado === "nublado") return `se espera una jornada ${sensacion(d.max)} y nublada`;
    return `se espera una jornada ${sensacion(d.max)} y sin lluvias`;
  }

  function nota(datos, dias, idx, publica) {
    const d = dias[idx], r = resumen(datos, d), fr = franjas(r.hs);
    const b = (t) => `<b>${t}</b>`;
    const cuando = idx === 0 ? `este ${b(fechaLarga(d))}` : idx === 1 ? `mañana, ${b(fechaLarga(d))},` : `el ${b(fechaLarga(d))}`;
    const titulo = `Clima en CABA: ${d.dia} ${adjTitulo(d)} y ${d.max}° de máxima`;
    const p = [];

    p.push(`Según el pronóstico del ${b("Servicio Meteorológico Nacional (SMN)")}, para ${cuando} ${frase1(d)} en la Ciudad de Buenos Aires, con una ${b(`mínima de ${d.min}°`)} y una ${b(`máxima de ${d.max}°`)}.`);

    const rango = (hs) => {
      const a = Math.round(Math.min(...hs.map(h => h.temp))), c = Math.round(Math.max(...hs.map(h => h.temp)));
      return a === c ? `alrededor de ${a}°` : `entre ${a}° y ${c}°`;
    };
    const partes = [["por la mañana", fr.manana], ["por la tarde", fr.tarde], ["por la noche", fr.noche]]
      .filter(([, hs]) => hs.length >= 3).map(([n, hs]) => [n, rango(hs)]);
    if (partes.length) {
      let t = `${cap(partes[0][0])} se esperan temperaturas de ${partes[0][1]}`;
      partes.slice(1).forEach(([n, r], i) => { t += (i === partes.length - 2 ? ", y " : "; ") + `${n}, ${r}`; });
      p.push(t + ".");
    }

    if ((d.lluvia || 0) >= 0.2) {
      const suma = (hs) => hs.reduce((s, h) => s + (h.lluvia || 0), 0);
      const fs = [["la mañana", suma(fr.manana)], ["la tarde", suma(fr.tarde)], ["la noche", suma(fr.noche)]].sort((x, y) => y[1] - x[1]);
      p.push(d.estado === "lloviznas"
        ? `Podrían registrarse ${b("lloviznas aisladas")}, sobre todo durante ${fs[0][0]}.`
        : `Se esperan ${b(d.estado === "tormenta" ? "lluvias fuertes" : "lluvias")} con un acumulado de unos ${b(mm(d.lluvia))}, principalmente durante ${fs[0][0]}.`);
    }

    const extra = [];
    if (r.viento !== null) {
      let v = `el viento soplará${r.dir !== undefined ? " del " + PUNTOS[Math.round(((r.dir % 360) + 360) % 360 / 45) % 8] : ""} a unos ${r.viento} km/h`;
      if (d.viento_max && d.viento_max >= r.viento + 8) v += `, con momentos de hasta ${d.viento_max} km/h`;
      extra.push(v);
    }
    if (r.hum !== null) extra.push(`la humedad rondará el ${r.hum}%`);
    if (extra.length) p.push(extra.map(cap).join(". ") + ".");

    const resto = publica ? [] : dias.slice(idx + 1);
    if (resto.length) {
      p.push(`${b("Cómo sigue:")}`);
      resto.forEach(x => p.push(`${b(cap(x.dia) + ":")} ${cap(estadoTexto(x))}. Mínima de ${x.min}° y máxima de ${x.max}°.`));
    }
    if (!publica) p.push(`<i>Fuente: Servicio Meteorológico Nacional (SMN).</i>`);

    const html = p.map(x => `<p>${x}</p>`).join("\n");
    const texto = p.map(x => x.replace(/<[^>]+>/g, "")).join("\n\n");
    return { titulo, html, texto };
  }

  // ---------------- consejos automáticos para la página pública
  function consejos(datos, dias, idx) {
    const d = dias[idx], sig = dias[idx + 1], fr = franjas(horasDe(datos, d.fecha));
    const c = [];
    const add = (i, col, t) => c.push({ i, col, t });
    const lluvia = d.estado === "lluvia" || d.estado === "tormenta";
    if (lluvia) {
      const suma = (hs) => hs.reduce((s, h) => s + (h.lluvia || 0), 0);
      const fs = [["la mañana", suma(fr.manana)], ["la tarde", suma(fr.tarde)], ["la noche", suma(fr.noche)]].sort((x, y) => y[1] - x[1]);
      add("ti-umbrella", "#9fc4ff", `Llevá paraguas: las lluvias se concentran durante ${fs[0][0]}.`);
      if (d.estado === "tormenta") add("ti-alert-triangle", "#FFC233", "Lluvias fuertes: evitá circular por calles que suelen anegarse.");
    } else if (d.estado === "lloviznas") add("ti-umbrella", "#9fc4ff", "Puede lloviznar: un paraguas chico no está de más.");
    if (d.max >= 28) add("ti-droplet", "#7FB2FF", "Tomá agua seguido, aunque no tengas sed.");
    if (d.max >= 30 && !lluvia) add("ti-sun", "#FFC233", "Evitá el sol directo entre las 11 y las 16.");
    else if (d.max >= 26 && d.estado === "soleado") add("ti-sun", "#FFC233", "Si vas a estar al aire libre, usá protector solar.");
    if (d.min <= 10) add("ti-jacket", "#cfcfcf", "Abrigate bien a la mañana y a la noche.");
    if (d.max - d.min >= 12) add("ti-shirt", "#cfcfcf", "Mucha diferencia entre la mañana y la tarde: vestite en capas.");
    if (d.viento_max && d.viento_max >= 35) add("ti-wind", "#cfcfcf", "Viento fuerte: cuidado con objetos sueltos en balcones y terrazas.");
    if (sig) {
      const cuando = idx === 0 ? "Mañana" : cap(sig.dia);
      const llSig = sig.estado === "lluvia" || sig.estado === "tormenta";
      if (llSig && !lluvia) add("ti-cloud-rain", "#9fc4ff", `${cuando} llegan las lluvias: tené el paraguas a mano.`);
      else if (!llSig && lluvia) add("ti-sun", "#FFC233", `${cuando} vuelve el tiempo seco.`);
      if (sig.max - d.max >= 5) add("ti-temperature-plus", "#FF4D4D", `${cuando} sube la temperatura: máxima de ${sig.max}°.`);
      else if (d.max - sig.max >= 5) add("ti-temperature-minus", "#7FB2FF", `${cuando} refresca: máxima de ${sig.max}°.`);
    }
    if (!c.length) add("ti-mood-smile", "#6dff6d", "Buen día para actividades al aire libre.");
    return c.slice(0, 4);
  }

  return { placa, valoresPlaca, nota, fechaCorta, consejos, ESTADO_TXT };
})());
