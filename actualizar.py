"""
Clima VIVE - actualizador automático.

Toma el pronóstico numérico del Servicio Meteorológico Nacional (SMN, modelo WRF,
datos abiertos en AWS, licencia CC BY 2.5 AR), se queda con el punto de CABA y
guarda un archivo chiquito (clima.json) que leen recuadro.html e index.html.

Lo corre solo una tarea de GitHub (ver .github/workflows/actualizar.yml).
"""

import json
import os
import sys
from datetime import datetime, timedelta, timezone

# Punto de CABA (Obelisco)
LAT, LON = -34.6037, -58.3816
BUCKET = "smn-ar-wrf"
RUTA = BUCKET + "/DATA/WRF/DET/{ini:%Y/%m/%d/%H}/WRFDETAR_01H_{ini:%Y%m%d_%H}_{h:03d}.nc"
HORAS = 72
AR = timezone(timedelta(hours=-3))
ARCHIVO = os.path.join(os.path.dirname(os.path.abspath(__file__)), "clima.json")

DIAS_ES = ["lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"]


def log(*a):
    print(*a, flush=True)


# ---------------------------------------------------------------- lectura SMN

def buscar_corrida(fs):
    """Devuelve la corrida (00 o 12 UTC) más reciente que ya tenga las 72 horas."""
    ahora = datetime.now(timezone.utc)
    base = ahora.replace(minute=0, second=0, microsecond=0, hour=0 if ahora.hour < 12 else 12)
    for i in range(6):
        ini = base - timedelta(hours=12 * i)
        if fs.exists(RUTA.format(ini=ini, h=HORAS)):
            return ini
        log("Corrida incompleta o inexistente:", ini.strftime("%Y-%m-%d %H UTC"))
    return None


def elegir(nombres, *claves):
    """Busca una variable por nombre exacto o, si no, por parte del nombre."""
    bajos = {n.lower(): n for n in nombres}
    for c in claves:
        if c.lower() in bajos:
            return bajos[c.lower()]
    for c in claves:
        for b, n in bajos.items():
            if c.lower() in b:
                return n
    return None


def ubicar_punto(ds):
    """Devuelve los índices de grilla más cercanos a CABA."""
    import numpy as np

    nombres = list(ds.variables)
    vlat = elegir(nombres, "lat", "latitude", "XLAT")
    vlon = elegir(nombres, "lon", "longitude", "XLONG")
    if vlat and vlon and ds[vlat].ndim >= 2:
        la = np.asarray(ds[vlat].values).squeeze()
        lo = np.asarray(ds[vlon].values).squeeze()
        d = (la - LAT) ** 2 + ((lo - LON) * np.cos(np.radians(LAT))) ** 2
        iy, ix = np.unravel_index(np.nanargmin(d), d.shape)
        dims = ds[vlat].dims[-2:]
        log("Punto por lat/lon:", float(la[iy, ix]), float(lo[iy, ix]))
        return {dims[0]: int(iy), dims[1]: int(ix)}

    # Si no hay lat/lon, se usa la proyección (como en la documentación del SMN)
    from pyproj import Proj

    a = ds["Lambert_Conformal"].attrs
    par = np.atleast_1d(a["standard_parallel"])
    p = Proj(proj="lcc", lat_1=float(par[0]), lat_2=float(par[-1]),
             lat_0=float(a["latitude_of_projection_origin"]),
             lon_0=float(a["longitude_of_central_meridian"]), datum="WGS84", units="m")
    x, y = p(LON, LAT)
    ix = int(abs(ds["x"].values - x).argmin())
    iy = int(abs(ds["y"].values - y).argmin())
    log("Punto por proyección:", ix, iy)
    return {"y": iy, "x": ix}


def a_kmh(valor, unidades):
    u = (unidades or "").lower().replace(" ", "")
    if "km" in u:
        return valor
    return valor * 3.6  # m/s -> km/h (unidad habitual del modelo)


def leer_smn():
    import numpy as np
    import s3fs
    import xarray as xr

    fs = s3fs.S3FileSystem(anon=True)
    ini = buscar_corrida(fs)
    if ini is None:
        raise RuntimeError("No se encontró ninguna corrida completa del SMN en los últimos 3 días")
    log("Usando corrida:", ini.strftime("%Y-%m-%d %H UTC"))

    punto, vars_ = None, None
    horas = []
    for h in range(0, HORAS + 1):
        ruta = RUTA.format(ini=ini, h=h)
        if not fs.exists(ruta):
            continue
        with fs.open(ruta, "rb") as f:
            ds = xr.open_dataset(f, engine="h5netcdf", decode_times=False)
            if punto is None:
                nombres = list(ds.data_vars)
                log("Variables del archivo:", nombres)
                vars_ = {
                    "temp": elegir(nombres, "T2", "temp"),
                    "lluvia": elegir(nombres, "PP", "prec", "rain"),
                    "viento": elegir(nombres, "magViento10", "mag", "wspd", "viento"),
                    "dir": elegir(nombres, "dirViento10", "dir"),
                    "hum": elegir(nombres, "HR2", "hr", "rh", "hum"),
                    "nubes": elegir(nombres, "nub", "cld", "cloud"),
                }
                log("Variables elegidas:", vars_)
                if not vars_["temp"]:
                    raise RuntimeError("El archivo no trae temperatura (T2)")
                punto = ubicar_punto(ds)
                todas = nombres
            fila = {"t": (ini + timedelta(hours=h)).astimezone(AR).strftime("%Y-%m-%dT%H:00")}
            for clave, nombre in vars_.items():
                if not nombre:
                    continue
                da = ds[nombre]
                sel = {k: v for k, v in punto.items() if k in da.dims}
                val = float(np.ravel(da.isel(sel).values)[0])
                if np.isnan(val):
                    continue
                if clave == "temp" and val > 150:  # Kelvin
                    val -= 273.15
                if clave == "viento":
                    val = a_kmh(val, da.attrs.get("units"))
                fila[clave] = round(val, 1)
            horas.append(fila)
            ds.close()
        log("Hora", h, "->", fila)

    if len(horas) < 24:
        raise RuntimeError("Muy pocas horas leídas: %d" % len(horas))
    return ini, horas, todas


# ---------------------------------------------------------------- armado

def unir_con_anterior(horas_nuevas):
    """Suma las horas de la corrida anterior del mismo día, para que la mínima
    de hoy incluya la madrugada aunque la corrida nueva empiece más tarde."""
    if not os.path.exists(ARCHIVO):
        return horas_nuevas
    try:
        with open(ARCHIVO, encoding="utf-8") as f:
            viejas = json.load(f).get("horas", [])
    except Exception:
        return horas_nuevas
    primera = horas_nuevas[0]["t"]
    desde = horas_nuevas[0]["t"][:10] + "T00:00"
    previas = [h for h in viejas if desde <= h["t"] < primera]
    return previas + horas_nuevas


def estado_dia(lluvia_mm, nubes=None):
    if lluvia_mm >= 10:
        return "tormenta"
    if lluvia_mm >= 1:
        return "lluvia"
    if lluvia_mm >= 0.2:
        return "lloviznas"
    if nubes is not None and nubes >= 70:
        return "nublado"
    return "soleado"


def armar_dias(horas, hoy):
    dias = []
    for i in range(3):
        fecha = (hoy + timedelta(days=i)).strftime("%Y-%m-%d")
        hs = [h for h in horas if h["t"].startswith(fecha) and "temp" in h]
        if len(hs) < 6:
            continue
        temps = [h["temp"] for h in hs]
        lluvia = round(sum(h.get("lluvia", 0) for h in hs), 1)
        diurnas = [h for h in hs if 9 <= int(h["t"][11:13]) <= 19]
        nubes = None
        if any("nubes" in h for h in diurnas):
            v = [h["nubes"] for h in diurnas if "nubes" in h]
            nubes = sum(v) / len(v)
            if nubes <= 1.0:
                nubes *= 100
        vientos = [h["viento"] for h in hs if "viento" in h]
        d = datetime.strptime(fecha, "%Y-%m-%d")
        dias.append({
            "fecha": fecha,
            "dia": DIAS_ES[d.weekday()],
            "min": round(min(temps)),
            "max": round(max(temps)),
            "lluvia": lluvia,
            "viento_max": round(max(vientos)) if vientos else None,
            "estado": estado_dia(lluvia, nubes),
            "horas_con_datos": len(hs),
        })
    return dias


def main():
    try:
        ini, horas, variables = leer_smn()
    except Exception as e:
        # Si falla, no se pisa el último pronóstico bueno.
        log("ERROR:", e)
        sys.exit(1)

    ahora = datetime.now(AR)
    horas = unir_con_anterior(horas)
    datos = {
        "actualizado": ahora.strftime("%Y-%m-%dT%H:%M"),
        "corrida": ini.strftime("%Y-%m-%d %H UTC"),
        "fuente": "Servicio Meteorológico Nacional (SMN) - pronóstico WRF, licencia CC BY 2.5 AR",
        "lugar": "Ciudad de Buenos Aires",
        "dias": armar_dias(horas, ahora.replace(hour=0, minute=0, second=0, microsecond=0)),
        "horas": horas,
        "variables": variables,
    }
    with open(ARCHIVO, "w", encoding="utf-8") as f:
        json.dump(datos, f, ensure_ascii=False, indent=1)
    log("Listo:", len(horas), "horas,", len(datos["dias"]), "días")


if __name__ == "__main__":
    main()
