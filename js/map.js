// Winterkarte als Globus und die Kamerafahrt zwischen zwei Orten.
import * as gl from '../vendor/maplibre-gl.mjs';
import { tween, kurven, mix, klemm, uhr } from './engine.js';

const themen = {
  winter: { land: '#a9bbdc', wasser: '#152a55', wald: '#7f98c4', gruen: '#b7c7e4', strasse: '#ffd58f', himmel: '#0d1a3c', horizont: '#4d66a3', nebel: '#6f86bd', dach: '#f4f8ff', wand: '#8793b8', licht: '#cfdcff' },
  tropen: { land: '#7d9a62', wasser: '#1c6f86', wald: '#3f7350', gruen: '#8faf6a', strasse: '#ffe2a6', himmel: '#3a3474', horizont: '#ff9d6b', nebel: '#f0a183', dach: '#e9c39a', wand: '#c98f6b', licht: '#ffd9b0' },
};
const UMFANG = 40075017;
const rad = Math.PI / 180;

function stil() {
  const f = themen.winter;
  const sanft = p => ({ [p + '-transition']: { duration: 3500, delay: 0 } });
  const strasse = (id, klassen, min, breite) => ({
    id, type: 'line', source: 'karte', 'source-layer': 'transportation', minzoom: min,
    filter: ['match', ['get', 'class'], klassen, true, false],
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: { 'line-color': f.strasse, 'line-opacity': 0.75, 'line-blur': 0.6, 'line-width': ['interpolate', ['exponential', 1.5], ['zoom'], ...breite], ...sanft('line-color') },
  });
  const flaeche = (id, quelle, farbe, filter, deck = 0.7) => ({
    id, type: 'fill', source: 'karte', 'source-layer': quelle, ...(filter && { filter }),
    paint: { 'fill-color': f[farbe], 'fill-opacity': deck, ...sanft('fill-color') },
  });
  const hoehe = ['coalesce', ['get', 'render_height'], 8];
  const sockel = ['coalesce', ['get', 'render_min_height'], 0];
  const leer = { type: 'FeatureCollection', features: [] };
  return {
    version: 8,
    projection: { type: 'globe' },
    glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
    light: { anchor: 'map', position: [1.3, 210, 40], color: f.licht, intensity: 0.42 },
    sources: {
      karte: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' },
      route: { type: 'geojson', data: leer },
      orte: { type: 'geojson', data: leer },
    },
    layers: [
      { id: 'land', type: 'background', paint: { 'background-color': f.land, ...sanft('background-color') } },
      flaeche('gruen', 'landcover', 'gruen', ['match', ['get', 'class'], ['grass', 'farmland'], true, false], 0.6),
      flaeche('wald', 'landcover', 'wald', ['==', ['get', 'class'], 'wood'], 0.75),
      flaeche('eis', 'landcover', 'dach', ['==', ['get', 'class'], 'ice'], 0.9),
      flaeche('park', 'park', 'wald', null, 0.35),
      flaeche('wasser', 'water', 'wasser', null, 1),
      { id: 'grenzen', type: 'line', source: 'karte', 'source-layer': 'boundary', filter: ['<=', ['coalesce', ['get', 'admin_level'], 9], 2], paint: { 'line-color': '#e8eefc', 'line-opacity': 0.35, 'line-width': 0.8 } },
      strasse('klein', ['minor', 'service', 'tertiary'], 12.5, [12.5, 0.4, 16, 5, 18, 14]),
      strasse('gross', ['motorway', 'trunk', 'primary', 'secondary'], 6, [6, 0.4, 12, 1.8, 16, 10, 18, 26]),
      { id: 'route', type: 'line', source: 'route', layout: { 'line-cap': 'round' }, paint: { 'line-color': '#ffe3a1', 'line-width': 2.4, 'line-dasharray': [0.2, 2.6], 'line-opacity': 0.95 } },
      {
        id: 'haeuser', type: 'fill-extrusion', source: 'karte', 'source-layer': 'building', minzoom: 13.2,
        paint: { 'fill-extrusion-pattern': 'fenster', 'fill-extrusion-height': hoehe, 'fill-extrusion-base': sockel, 'fill-extrusion-opacity': 1 },
      },
      {
        id: 'daecher', type: 'fill-extrusion', source: 'karte', 'source-layer': 'building', minzoom: 13.2,
        paint: { 'fill-extrusion-color': f.dach, 'fill-extrusion-height': ['+', hoehe, 1.1], 'fill-extrusion-base': hoehe, ...sanft('fill-extrusion-color') },
      },
      { id: 'schein', type: 'circle', source: 'orte', paint: { 'circle-color': '#ffc657', 'circle-radius': 26, 'circle-blur': 1, 'circle-opacity': ['case', ['get', 'an'], 0.85, 0.25] } },
      { id: 'punkt', type: 'circle', source: 'orte', paint: { 'circle-color': ['case', ['get', 'an'], '#fff6da', '#ffd98c'], 'circle-radius': ['case', ['get', 'an'], 5, 3.5] } },
    ],
    sky: { 'sky-color': f.himmel, 'horizon-color': f.horizont, 'fog-color': f.nebel, 'sky-horizon-blend': 0.7, 'horizon-fog-blend': 0.6, 'fog-ground-blend': 0.55, 'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 0.5, 7, 0.5, 11, 0] },
  };
}

function fensterbild(thema) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d');
  x.fillStyle = themen[thema].wand;
  x.fillRect(0, 0, 64, 64);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    x.fillStyle = (i * 7 + j * 5) % 4 < 2 ? '#ffd27a' : '#4b5a86';
    x.fillRect(i * 16 + 5, j * 16 + 4, 6, 9);
  }
  return x.getImageData(0, 0, 64, 64);
}

export function baueKarte(behaelter) {
  const map = new gl.Map({
    container: behaelter, style: stil(), interactive: false, center: [22, 34], zoom: 1.6, attributionControl: false,
    maxPitch: 75, fadeDuration: 0, pixelRatio: Math.min(devicePixelRatio, 1.75), canvasContextAttributes: { antialias: true },
  });
  map.addControl(new gl.AttributionControl({ compact: true }), 'top-left');
  // Quellenhinweis erst ausgeschrieben, danach als Info-Knopf
  setTimeout(() => map.getContainer().querySelector('.maplibregl-ctrl-attrib')?.classList.remove('maplibregl-compact-show'), 7000);
  map.on('styleimagemissing', e => { if (e.id === 'fenster' && !map.hasImage('fenster')) map.addImage('fenster', fensterbild('winter'), { pixelRatio: 2 }); });
  map.on('error', e => console.debug('Karte:', e.error?.message));
  const bereit = new Promise(r => { map.once('style.load', r); setTimeout(r, 6000); });
  const mitStil = f => bereit.then(() => { try { f(); } catch (e) { console.debug('Karte:', e.message); } });
  mitStil(() => { if (!map.hasImage('fenster')) map.addImage('fenster', fensterbild('winter'), { pixelRatio: 2 }); });

  function thema(name) {
    const f = themen[name];
    mitStil(() => {
      map.setPaintProperty('land', 'background-color', f.land);
      for (const [id, k] of [['gruen', 'gruen'], ['wald', 'wald'], ['park', 'wald'], ['wasser', 'wasser']]) map.setPaintProperty(id, 'fill-color', f[k]);
      for (const id of ['klein', 'gross']) map.setPaintProperty(id, 'line-color', f.strasse);
      map.setPaintProperty('daecher', 'fill-extrusion-color', f.dach);
      map.updateImage('fenster', fensterbild(name));
      map.setSky({ ...stil().sky, 'sky-color': f.himmel, 'horizon-color': f.horizont, 'fog-color': f.nebel });
    });
  }

  const punkte = (liste, an) => mitStil(() => map.getSource('orte').setData({
    type: 'FeatureCollection',
    features: liste.map((o, i) => ({ type: 'Feature', properties: { an: i <= an }, geometry: { type: 'Point', coordinates: [o.lon, o.lat] } })),
  }));
  const route = paare => mitStil(() => map.getSource('route').setData({
    type: 'FeatureCollection',
    features: paare.map(([a, b]) => ({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: Array.from({ length: 81 }, (_, i) => bogen(a, b, i / 80)) } })),
  }));

  // Kacheln am Ziel schon laden, während der Brief gelesen wird
  let vorlage;
  async function vorladen(ort, von) {
    try {
      vorlage ??= (await (await fetch('https://tiles.openfreemap.org/planet')).json()).tiles[0];
      const auftraege = [];
      for (const z of [6, 10, 12, 13, 14]) {
        const n = 2 ** z, x = Math.floor((ort.lon + 180) / 360 * n), y = Math.floor((1 - Math.asinh(Math.tan(ort.lat * rad)) / Math.PI) / 2 * n);
        const r = z > 12 ? 1 : 0;
        for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) auftraege.push(vorlage.replace('{z}', z).replace('{x}', x + i).replace('{y}', y + j));
      }
      if (von) for (const z of [3, 4, 5]) for (let i = 0; i <= 24; i++) {
        const [lon, lat] = bogen(von, ort, i / 24), n = 2 ** z;
        auftraege.push(vorlage.replace('{z}', z).replace('{x}', Math.floor((lon + 180) / 360 * n)).replace('{y}', Math.floor((1 - Math.asinh(Math.tan(lat * rad)) / Math.PI) / 2 * n)));
      }
      await Promise.allSettled([...new Set(auftraege)].map(u => fetch(u, { priority: 'low' })));
    } catch { /* nur eine Beschleunigung */ }
  }

  // Kamerafahrt nach van Wijk und Nuij: hoch genug fliegen, um Start und Ziel zu verbinden
  function flug(a, b, jeSchritt) {
    const d = Math.max(200, entfernung(a, b)), nah = d < 40000;
    const rho = nah ? 0.72 : d < 1.5e6 ? 1.15 : 1.3;
    const px = 900, z0 = 16.1, z1 = 16.1;
    const w0 = px * UMFANG * Math.cos(a.lat * rad) / (512 * 2 ** z0), w1 = px * UMFANG * Math.cos(b.lat * rad) / (512 * 2 ** z1);
    const r2 = rho * rho;
    const b0 = (w1 * w1 - w0 * w0 + r2 * r2 * d * d) / (2 * w0 * r2 * d), b1 = (w1 * w1 - w0 * w0 - r2 * r2 * d * d) / (2 * w1 * r2 * d);
    const q0 = -Math.asinh(b0), q1 = -Math.asinh(b1), S = (q1 - q0) / rho;
    const dauer = nah ? 13 : d < 1.5e6 ? 15 : 22;
    let drehung = richtung(a, bogen(a, b, 0.02));
    return tween(dauer, (_, p) => {
      // Auf langen Strecken oben im All langsamer werden
      const e = d > 1.5e6 ? p + 0.62 * Math.sin(2 * Math.PI * p) / (2 * Math.PI) : mix(p, kurven.sanft(p), 0.75), s = e * S;
      const u = klemm(w0 / (r2 * d) * (Math.cosh(q0) * Math.tanh(rho * s + q0) - Math.sinh(q0)), 0, 1);
      const w = w0 * Math.cosh(q0) / Math.cosh(rho * s + q0);
      const mitte = bogen(a, b, u);
      const zoom = Math.max(innerWidth < 600 ? 2.1 : 2.5, Math.log2(px * UMFANG * Math.cos(mitte[1] * rad) / (512 * w)));
      if (u < 0.985) drehung = richtung({ lon: mitte[0], lat: mitte[1] }, [b.lon, b.lat]);
      const hoch = klemm((zoom - 3) / 9, 0, 1);
      map.jumpTo({ center: mitte, zoom, bearing: drehung * mix(0.35, 1, hoch), pitch: mix(18, 66, hoch), padding: { top: 0, bottom: 0, left: 0, right: 0 } });
      jeSchritt?.({ p, u, zoom, rest: d * (1 - u), hoch });
    }, kurven.linear);
  }

  // Ruhende Weltkugel für Anfang und Ende
  let drehen = 0;
  function weltkugel(mitte, zoom, versatz = 0) {
    map.jumpTo({ center: mitte, zoom, bearing: 0, pitch: 0, padding: { top: Math.max(0, versatz), bottom: Math.max(0, -versatz), left: 0, right: 0 } });
    drehen = uhr.ruhig ? 0 : 1;
  }
  const drehe = dt => {
    if (!drehen) return;
    const c = map.getCenter();
    map.jumpTo({ center: [c.lng + dt * 1.6, c.lat] });
  };
  return { map, bereit, thema, punkte, route, vorladen, flug, weltkugel, drehe, halt: () => { drehen = 0; } };
}

export function entfernung(a, b) {
  const s = Math.sin((b.lat - a.lat) * rad / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin((b.lon - a.lon) * rad / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(s));
}
function bogen(a, b, p) {
  const k = o => [Math.cos(o.lat * rad) * Math.cos(o.lon * rad), Math.cos(o.lat * rad) * Math.sin(o.lon * rad), Math.sin(o.lat * rad)];
  const A = k(a), B = k(b), w = Math.acos(klemm(A[0] * B[0] + A[1] * B[1] + A[2] * B[2], -1, 1));
  if (w < 1e-9) return [a.lon, a.lat];
  const f = Math.sin((1 - p) * w) / Math.sin(w), g = Math.sin(p * w) / Math.sin(w);
  const [x, y, z] = [0, 1, 2].map(i => A[i] * f + B[i] * g);
  return [Math.atan2(y, x) / rad, Math.atan2(z, Math.hypot(x, y)) / rad];
}
function richtung(a, [lon, lat]) {
  const dl = (lon - a.lon) * rad, f = a.lat * rad, g = lat * rad;
  return Math.atan2(Math.sin(dl) * Math.cos(g), Math.cos(f) * Math.sin(g) - Math.sin(f) * Math.cos(g) * Math.cos(dl)) / rad;
}
