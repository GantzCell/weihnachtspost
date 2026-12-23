// Die fünf gezeichneten Orte und was dort passiert.
import * as T from '../vendor/three.module.js';
import { tween, pause, kurven, mix, uhr } from './engine.js?v=754d3de1db';
import { baueGeschenk, baueUmschlag, mat } from './sleigh.js?v=754d3de1db';
import { klang } from './sound.js?v=754d3de1db';

const v = (x, y, z) => new T.Vector3(x, y, z);
// Gleiche Farben teilen sich ein Material, damit alles in wenigen Zeichenaufrufen landet
const vorrat = new Map();
const einmal = (schluessel, baue) => { if (!vorrat.has(schluessel)) vorrat.set(schluessel, baue()); return vorrat.get(schluessel); };
const m = (color, o) => (o ? new T.MeshStandardMaterial({ color, roughness: 0.88, ...o }) : einmal('m' + new T.Color(color).getHex(), () => new T.MeshStandardMaterial({ color, roughness: 0.88 })));
const leucht = (color, staerke = 1) => einmal('l' + color + '/' + staerke, () => new T.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: staerke, roughness: 0.6 }));

const paletten = {
  winter: { oben: '#0a1636', mitte: '#27407c', unten: '#8d9fcd', nebel: '#5b70a8', boden: 0xe9f0ff, himmelslicht: 0x9fb6ff, bodenlicht: 0x54628f, sonne: 0xc6d6ff, staerke: 1.5, umgebung: 1.5 },
  tropen: { oben: '#262a63', mitte: '#a4557f', unten: '#f2a277', nebel: '#eaa07c', boden: 0xc4a274, himmelslicht: 0xffd6c4, bodenlicht: 0x7d6266, sonne: 0xffcf9c, staerke: 1.9, umgebung: 1.7 },
};

// Viele Quader je Material in einem einzigen Zeichenaufruf
class Quader {
  constructor(ziel, geo) { this.ziel = ziel; this.geo = geo; this.listen = new Map(); }
  setze(material, x, y, z, bx, by, bz, ry = 0, rz = 0) {
    if (!this.listen.has(material)) this.listen.set(material, []);
    this.listen.get(material).push(new T.Matrix4().compose(v(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(0, ry, rz)), v(bx, by, bz)));
  }
  fertig() {
    const geo = this.geo ?? new T.BoxGeometry(1, 1, 1);
    for (const [material, liste] of this.listen) {
      const n = new T.InstancedMesh(geo, material, liste.length);
      liste.forEach((mm, i) => n.setMatrixAt(i, mm));
      n.castShadow = !material.emissiveIntensity || material.emissive.getHex() === 0;
      n.receiveShadow = true;
      n.frustumCulled = false;
      this.ziel.add(n);
    }
  }
}
const netz = (ziel, geo, material, x, y, z) => {
  const n = new T.Mesh(geo, material);
  n.position.set(x, y, z);
  n.castShadow = n.receiveShadow = true;
  ziel.add(n);
  return n;
};

let punktbild;
function weicherPunkt() {
  if (punktbild) return punktbild;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,.75)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  return punktbild = new T.CanvasTexture(c);
}
export function punktwolke(anzahl, groesse, farbe, addieren = false) {
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.BufferAttribute(new Float32Array(anzahl * 3), 3));
  const p = new T.Points(geo, new T.PointsMaterial({ map: weicherPunkt(), size: groesse, color: farbe, transparent: true, depthWrite: false, blending: addieren ? T.AdditiveBlending : T.NormalBlending, fog: false }));
  p.frustumCulled = false;
  return p;
}
function lichterkette(ziel, punkte, anzahl, farben = [0xffd27a]) {
  const k = new T.CatmullRomCurve3(punkte);
  netz(ziel, new T.TubeGeometry(k, anzahl, 0.012, 4), m(0x2a2a30), 0, 0, 0);
  const birnen = new Quader(ziel, new T.SphereGeometry(0.065, 8, 6));
  const arten = farben.map(f => leucht(f, 2.2));
  k.getSpacedPoints(anzahl).forEach((p, i) => birnen.setze(arten[i % arten.length], p.x, p.y - 0.07, p.z, 1, 1, 1));
  birnen.fertig();
}

function grundszene(palette) {
  const p = paletten[palette];
  const scene = new T.Scene();
  scene.fog = new T.Fog(p.nebel, 26, 85);
  const himmel = new T.Mesh(new T.SphereGeometry(120, 32, 20), new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, fog: false,
    uniforms: { a: { value: new T.Color(p.oben) }, b: { value: new T.Color(p.mitte) }, c: { value: new T.Color(p.unten) } },
    vertexShader: 'varying vec3 r;void main(){r=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'uniform vec3 a,b,c;varying vec3 r;void main(){float h=normalize(r).y;vec3 f=mix(c,b,smoothstep(-.02,.24,h));f=mix(f,a,smoothstep(.2,.75,h));gl_FragColor=vec4(f,1.);\n#include <colorspace_fragment>\n}',
  }));
  scene.add(himmel, new T.HemisphereLight(p.himmelslicht, p.bodenlicht, p.umgebung));
  const sonne = new T.DirectionalLight(p.sonne, p.staerke);
  sonne.position.set(-9, 16, 13);
  sonne.castShadow = true;
  sonne.shadow.mapSize.set(1024, 1024);
  Object.assign(sonne.shadow.camera, { left: -15, right: 15, top: 17, bottom: -10, near: 1, far: 55 });
  sonne.shadow.normalBias = 0.05;
  scene.add(sonne);
  const sterne = punktwolke(260, 0.9, 0xffffff);
  const s = sterne.geometry.attributes.position;
  for (let i = 0; i < s.count; i++) {
    const w = Math.random() * 6.283, h = 0.18 + Math.random() * 0.8, r = Math.sqrt(1 - h * h);
    s.setXYZ(i, Math.cos(w) * r * 105, h * 105, Math.sin(w) * r * 105);
  }
  sterne.material.opacity = palette === 'winter' ? 0.9 : 0.4;
  scene.add(sterne);
  return scene;
}

function schneefall(scene) {
  const n = innerWidth < 700 ? 420 : 800, p = punktwolke(n, 0.15, 0xffffff), a = p.geometry.attributes.position, tempo = [];
  for (let i = 0; i < n; i++) { a.setXYZ(i, Math.random() * 34 - 17, Math.random() * 15, Math.random() * 26 - 11); tempo.push(0.6 + Math.random() * 0.9); }
  scene.add(p);
  return (dt, t) => {
    for (let i = 0; i < n; i++) {
      let y = a.getY(i) - tempo[i] * dt;
      if (y < 0) y += 15;
      a.setY(i, y);
      a.setX(i, a.getX(i) + Math.sin(t * 0.8 + i) * dt * 0.25);
    }
    a.needsUpdate = true;
  };
}

const schnee = m(0xf3f7ff), nadel = m(0x1f5a4c), stamm = m(0x5b4032), holz = m(0x7a4a2c), warm = leucht(0xffb347, 0.95), dunkelglas = m(0x26345f, { roughness: 0.25 }), stein = m(0x8f97ab);

function tanne(ziel, x, z, h = 3, geschmueckt = false) {
  const g = new T.Group();
  netz(g, new T.CylinderGeometry(0.1 * h / 3, 0.14 * h / 3, h * 0.2, 8), stamm, 0, h * 0.1, 0);
  for (let i = 0; i < 4; i++) {
    const r = h * (0.32 - i * 0.065), y = h * (0.32 + i * 0.19);
    netz(g, new T.ConeGeometry(r, h * 0.32, 11), nadel, 0, y, 0);
    netz(g, new T.ConeGeometry(r * 0.72, h * 0.2, 11), schnee, 0, y + h * 0.066, 0);
  }
  if (geschmueckt) {
    const farben = [leucht(0xffd27a, 2), leucht(0xff6a55, 1.6), leucht(0x8fd0ff, 1.6)], kugeln = new Quader(g, new T.SphereGeometry(0.06, 8, 6));
    for (let i = 0; i < 46; i++) {
      const q = i / 46, w = i * 1.05, r = h * 0.31 * (1 - q) + 0.05;
      kugeln.setze(farben[i % 3], Math.cos(w) * r, h * (0.23 + q * 0.72), Math.sin(w) * r, 1, 1, 1);
    }
    kugeln.fertig();
    const stern = netz(g, new T.OctahedronGeometry(0.17), leucht(0xffe08a, 2.4), 0, h * 1.08, 0);
    stern.scale.set(1, 1.35, 0.6);
  }
  g.position.set(x, 0, z);
  ziel.add(g);
}
function laterne(ziel, x, z) {
  const eisen = m(0x232838);
  netz(ziel, new T.CylinderGeometry(0.05, 0.08, 3, 8), eisen, x, 1.5, z);
  netz(ziel, new T.CylinderGeometry(0.2, 0.13, 0.42, 6), leucht(0xffd98a, 2), x, 3.2, z).castShadow = false;
  netz(ziel, new T.ConeGeometry(0.28, 0.24, 6), eisen, x, 3.52, z);
  netz(ziel, new T.SphereGeometry(0.17, 10, 6), schnee, x, 3.62, z).scale.y = 0.5;
  const l = new T.PointLight(0xffc36b, 9, 9, 1.8);
  l.position.set(x, 3.1, z + 0.3);
  ziel.add(l);
}
function kranz(ziel, x, y, z, r = 0.3) {
  netz(ziel, new T.TorusGeometry(r, r * 0.32, 9, 22), nadel, x, y, z);
  for (let i = 0; i < 7; i++) netz(ziel, new T.SphereGeometry(r * 0.13, 8, 6), mat.rot, x + Math.cos(i * 0.9) * r, y + Math.sin(i * 0.9) * r, z + r * 0.28);
  for (const s of [-1, 1]) { const b = netz(ziel, new T.TorusGeometry(r * 0.24, r * 0.09, 7, 14), mat.rot, x + s * r * 0.24, y - r, z + r * 0.25); b.scale.y = 0.7; }
}
function tuer(ziel, q, x, y, z, farbe) {
  const t = m(farbe, { roughness: 0.5 });
  q.setze(stein, x, y + 1.32, z - 0.03, 1.72, 2.64, 0.16);
  q.setze(t, x, y + 1.12, z + 0.05, 1.32, 2.24, 0.12);
  for (const s of [-1, 1]) for (const [h, g] of [[0.55, 0.7], [1.55, 0.9]]) q.setze(m(new T.Color(farbe).multiplyScalar(0.72)), x + s * 0.31, y + h, z + 0.12, 0.44, g, 0.03);
  q.setze(warm, x, y + 2.42, z + 0.07, 1.3, 0.26, 0.06);
  netz(ziel, new T.SphereGeometry(0.055, 10, 8), mat.gold, x + 0.08, y + 1.05, z + 0.17);
  kranz(ziel, x, y + 1.62, z + 0.2, 0.29);
  const l = new T.PointLight(0xffbf66, 14, 9, 1.7);
  l.position.set(x, y + 2.7, z + 1.3);
  ziel.add(l);
}

function fernsicht(q, ziel) {
  const dunst = m(0x46598f, { fog: true });
  for (let i = 0; i < 16; i++) q.setze(dunst, -38 + i * 5, 5 + ((i * 7) % 5), -24 - (i % 3) * 3, 4.6, 10 + ((i * 7) % 5) * 2, 4);
  const tx = -29, tz = -34;
  netz(ziel, new T.CylinderGeometry(0.3, 0.8, 20, 12), dunst, tx, 10, tz);
  netz(ziel, new T.SphereGeometry(1.7, 18, 12), dunst, tx, 20, tz);
  netz(ziel, new T.CylinderGeometry(0.08, 0.2, 8, 8), dunst, tx, 25, tz);
  netz(ziel, new T.SphereGeometry(0.28, 8, 6), leucht(0xff4433, 3), tx, 29, tz);
}

function boden(scene, farbe) {
  const n = netz(scene, new T.CircleGeometry(90, 48), m(farbe, { roughness: 1 }), 0, 0, 0);
  n.rotation.x = -Math.PI / 2;
  n.castShadow = false;
}

const bauplan = {
  abflug: plattenbau,
  haustuer: loggienstrasse,
  schornstein: hausszene,
  wohnanlage,
  tropen: hotelszene,
};

// Kahler Straßenbaum aus dünnen Ästen, mit Schnee auf den dicken
function kahlbaum(q, x, z, h, saat = 1) {
  let n = saat * 7919;
  const zufall = () => (n = (n * 16807) % 2147483647) / 2147483647, rinde = m(0x54463f);
  const ast = (ax, ay, az, laenge, dick, rz, ry, tiefe) => {
    const dx = -Math.sin(rz) * Math.cos(ry), dy = Math.cos(rz), dz = Math.sin(rz) * Math.sin(ry);
    q.setze(rinde, ax + dx * laenge / 2, ay + dy * laenge / 2, az + dz * laenge / 2, dick, laenge, dick, ry, rz);
    if (tiefe < 3 && tiefe > 0) q.setze(schnee, ax + dx * laenge / 2, ay + dy * laenge / 2 + dick * 0.6, az + dz * laenge / 2, dick * 0.8, laenge * 0.8, dick * 0.8, ry, rz);
    if (tiefe >= 3) return;
    for (let i = 0; i < (tiefe ? 3 : 5); i++) { const wo = 0.62 + zufall() * 0.38; ast(ax + dx * laenge * wo, ay + dy * laenge * wo, az + dz * laenge * wo, laenge * (0.5 + zufall() * 0.2), dick * 0.52, rz * 0.5 + 0.35 + zufall() * 0.5, ry + i * 6.28 / (tiefe ? 3 : 5) + zufall(), tiefe + 1); }
  };
  ast(x, 0, z, h * 0.46, h * 0.034, 0.02, 0, 0);
}

function fahrrad(ziel, x, z, farbe, dreh = 0) {
  const g = new T.Group(), rahmen = m(farbe, { roughness: 0.4 }), reifen = m(0x1d1f26);
  for (const s of [-0.52, 0.52]) netz(g, new T.TorusGeometry(0.33, 0.028, 6, 24), reifen, s, 0.35, 0);
  const stab = (ax, ay, bx, by) => { const l = Math.hypot(bx - ax, by - ay), n = netz(g, new T.CylinderGeometry(0.022, 0.022, l, 6), rahmen, (ax + bx) / 2, (ay + by) / 2, 0); n.rotation.z = Math.atan2(by - ay, bx - ax) - Math.PI / 2; };
  stab(-0.52, 0.35, -0.12, 0.35); stab(-0.12, 0.35, -0.24, 0.86); stab(-0.12, 0.35, 0.36, 0.8); stab(-0.2, 0.75, 0.36, 0.8); stab(0.36, 0.95, 0.52, 0.35); stab(-0.52, 0.35, -0.2, 0.75);
  netz(g, new T.BoxGeometry(0.26, 0.05, 0.12), schnee, -0.24, 0.9, 0);
  netz(g, new T.BoxGeometry(0.04, 0.04, 0.5), reifen, 0.36, 0.98, 0);
  g.position.set(x, 0, z); g.rotation.y = dreh;
  ziel.add(g);
}

function auto(ziel, x, z, farbe, dreh = 0) {
  const g = new T.Group(), lack = m(farbe, { roughness: 0.35, metalness: 0.2 }), glas = m(0x27324f, { roughness: 0.15 }), reifen = m(0x1d1f26);
  const form = (punkte, tiefe, material, dz) => { const k = new T.Shape(punkte.map(([a, b]) => new T.Vector2(a, b))), e = new T.ExtrudeGeometry(k, { depth: tiefe, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 2 }); netz(g, e, material, 0, 0, dz); };
  form([[-1.75, 0.32], [1.75, 0.32], [1.8, 0.7], [1.05, 0.9], [-1.7, 0.92]], 1.4, lack, -0.7);
  form([[-1.45, 0.92], [0.95, 0.9], [0.4, 1.38], [-1.15, 1.4]], 1.2, glas, -0.6);
  form([[-1.2, 1.4], [0.42, 1.38], [0.36, 1.54], [-1.1, 1.56]], 1.2, schnee, -0.6);
  form([[1.05, 0.93], [1.72, 0.78], [1.7, 0.86], [1.06, 1.02]], 1.2, schnee, -0.6);
  for (const a of [-1.1, 1.1]) for (const b of [-0.72, 0.72]) netz(g, new T.CylinderGeometry(0.32, 0.32, 0.2, 18), reifen, a, 0.32, b).rotation.x = Math.PI / 2;
  g.position.set(x, 0, z); g.rotation.y = dreh;
  ziel.add(g);
}

function klinker(rx, ry) {
  const t = leinwand(256, 256, x => {
    x.fillStyle = '#6d5a50'; x.fillRect(0, 0, 256, 256);
    for (let r = 0; r < 12; r++) for (let i = -1; i < 5; i++) { x.fillStyle = ['#8f4a37', '#7d3d2f', '#9c5842', '#84473a'][(i * 3 + r * 5 + 8) % 4]; x.fillRect(i * 58 + (r % 2) * 29 + 2, r * 21.33 + 2, 53, 17); }
  });
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.repeat.set(rx, ry);
  return m(0xffffff, { map: t });
}
const nummernschild = nr => leuchtbild(leinwand(96, 96, x => { x.fillStyle = '#f7f4ea'; x.fillRect(0, 0, 96, 96); x.fillStyle = '#22242c'; x.font = '700 48px Text, sans-serif'; x.textAlign = 'center'; x.fillText(nr, 48, 65, 84); }));

// Rötlich verputztes Haus mit weißen Fensterrahmen, zwei Loggien je Etage und Klinkersockel
function loggienhaus(ziel, q, { x, tiefer = 0, nummer, tuerlicht }) {
  const z = -4, breite = 10.4, st = 2.75, h = 5 * st + 0.9 - tiefer, putz = m('#d39a76'), weiss = m('#f3efe6'), gruen = m('#5f776b'), eisen = m('#6a4a40'), innen = m('#3d4c47'), rolladen = m('#cfcac0');
  q.setze(putz, x, h / 2, z - 2, breite, h, 4);
  netz(ziel, new T.BoxGeometry(breite + 0.06, 0.75, 0.12), klinker(6, 1.1), x, 0.375, z + 0.04);
  for (const k of [-3.9, -2.1, 2.1, 3.9]) q.setze(dunkelglas, x + k, 0.42, z + 0.1, 0.9, 0.34, 0.06);
  const fenster = (fx, fy, b, hh, art) => {
    q.setze(weiss, x + fx, fy, z + 0.04, b + 0.32, hh + 0.32, 0.14);
    q.setze(art === 'zu' ? rolladen : art ? warm : dunkelglas, x + fx, fy, z + 0.1, b, hh, 0.08);
    if (art === 'zu') { for (let i = 1; i < 8; i++) q.setze(putz, x + fx, fy - hh / 2 + i * hh / 8, z + 0.145, b, 0.012, 0.01); }
    else { for (const k of b > 1.2 ? [-b / 6, b / 6] : [0]) q.setze(weiss, x + fx + k, fy, z + 0.15, 0.06, hh, 0.04); q.setze(weiss, x + fx, fy + hh * 0.2, z + 0.15, b, 0.05, 0.04); }
    q.setze(schnee, x + fx, fy - hh / 2 - 0.12, z + 0.18, b + 0.3, 0.09, 0.26);
  };
  const y0 = 0.75 - tiefer;
  fenster(-4.1, 1.95, 1.3, 1.35, true); fenster(-2.35, 1.95, 0.72, 1.35, false); fenster(2.35, 1.95, 0.72, 1.35, 'zu'); fenster(4.1, 1.95, 1.3, 1.35, 'zu');
  for (let s = 1; s < 5; s++) {
    const fy = y0 + s * st + 1.25;
    fenster(-4.1, fy, 1.15, 1.4, (s + x) % 3 > 0.5); fenster(4.1, fy, 1.15, 1.4, s % 2 === 0);
    for (const k of [-1, 1]) {
      const lx = k * 1.42, an = (s * 2 + k + 3) % 4 < 2;
      q.setze(weiss, x + lx, fy + 0.02, z + 0.05, 2.62, 1.92, 0.16);
      q.setze(gruen, x + lx, fy + 0.02, z + 0.1, 2.36, 1.66, 0.1);
      q.setze(innen, x + lx, fy + 0.72, z + 0.155, 2.36, 0.26, 0.01);
      q.setze(weiss, x + lx - 0.35, fy + 0.02, z + 0.15, 1.1, 1.3, 0.02); q.setze(an ? warm : dunkelglas, x + lx - 0.35, fy + 0.02, z + 0.165, 0.94, 1.14, 0.02);
      q.setze(weiss, x + lx + 0.62, fy - 0.12, z + 0.15, 0.62, 1.55, 0.02); q.setze(an ? warm : dunkelglas, x + lx + 0.62, fy - 0.02, z + 0.165, 0.46, 1.2, 0.02);
      q.setze(putz, x + lx, fy - 0.68, z + 0.2, 2.4, 0.34, 0.12);
      q.setze(eisen, x + lx, fy - 0.32, z + 0.28, 2.4, 0.045, 0.045);
      for (let i = 0; i < 9; i++) q.setze(eisen, x + lx - 1.12 + i * 0.28, fy - 0.42, z + 0.28, 0.022, 0.22, 0.022);
      q.setze(schnee, x + lx, fy - 0.29, z + 0.28, 2.4, 0.05, 0.08);
      if ((s + k) % 3 === 0) for (let i = 0; i < 6; i++) q.setze(i % 2 ? nadel : m('#b5473c'), x + lx - 0.9 + i * 0.34, fy - 0.24, z + 0.36, 0.22, 0.16, 0.16, i);
      if (an) for (let i = 0; i < 9; i++) q.setze([warm, leucht(0xff6a55, 1.6)][i % 2], x + lx - 1.08 + i * 0.27, fy - 0.35 - (i % 2) * 0.05, z + 0.32, 0.055, 0.055, 0.055);
    }
  }
  const schuessel = netz(ziel, new T.SphereGeometry(0.32, 16, 8, 0, 6.3, 0, 0.9), m(0xf1f2f5, { side: T.DoubleSide }), x - 0.75, y0 + 3 * st + 1.05, z + 0.42);
  schuessel.rotation.set(1.2, 0, 0.5);
  // Dachkante und spitze Gauben
  q.setze(m('#4a4a52'), x, h + 0.1, z - 1.6, breite + 0.5, 0.3, 5.4);
  q.setze(schnee, x, h + 0.34, z - 1.6, breite + 0.5, 0.2, 5.4);
  for (const k of [-3.2, 1.2]) {
    const d = netz(ziel, new T.ExtrudeGeometry(new T.Shape([new T.Vector2(-0.95, 0), new T.Vector2(0.95, 0), new T.Vector2(0, 1.6)]), { depth: 1.4, bevelEnabled: false }), weiss, x + k, h + 0.35, z - 1.2);
    d.castShadow = false;
    q.setze(warm, x + k, h + 0.78, z + 0.22, 0.55, 0.5, 0.05);
    for (const s of [-1, 1]) q.setze(m('#c4623c'), x + k + s * 0.52, h + 1.2, z - 0.45, 0.16, 1.98, 1.65, 0, s * 0.536);
  }
  // Tür in der Klinkernische
  q.setze(weiss, x, 1.72, z + 0.08, 2.3, 2.95, 0.2);
  netz(ziel, new T.BoxGeometry(2, 2.8, 0.08), klinker(2, 3), x, 1.65, z + 0.17);
  const rot = m('#7e2a24', { roughness: 0.5 });
  q.setze(rot, x, 1.62, z + 0.23, 1.24, 2.74, 0.08);
  for (let i = -1; i < 2; i++) q.setze(tuerlicht ? warm : dunkelglas, x + i * 0.36, 2.55, z + 0.275, 0.31, 0.62, 0.03);
  q.setze(m('#642019'), x, 2.16, z + 0.28, 1.24, 0.07, 0.04);
  q.setze(mat.gold, x - 0.48, 1.2, z + 0.3, 0.05, 0.24, 0.06);
  q.setze(stein, x, 0.12, z + 0.75, 2.5, 0.24, 1.2);
  q.setze(schnee, x, 3.28, z + 0.2, 2.4, 0.12, 0.3);
  if (nummer) { const n = netz(ziel, new T.PlaneGeometry(0.34, 0.34), nummernschild(nummer), x, 2.62, z + 0.3); n.castShadow = false; }
}

function loggienstrasse({ nummer = '' }) {
  const scene = grundszene('winter'), q = new Quader(scene), z = -4;
  boden(scene, paletten.winter.boden);
  loggienhaus(scene, q, { x: 0, nummer, tuerlicht: true });
  loggienhaus(scene, q, { x: 10.5, tiefer: 1.3, tuerlicht: false });
  kranz(scene, 0, 1.62, z + 0.36, 0.3);
  const tl = new T.PointLight(0xffbf66, 15, 9, 1.7);
  tl.position.set(0, 3, z + 1.6); scene.add(tl);
  for (const s of [-1, 1]) tanne(scene, s * 1.75, z + 0.85, 1.5, true);

  // Linkes Nachbarhaus: cremefarben, runde Balkone, unten Gaststätte mit orangefarbener Markise
  const creme = m('#f2dfa8'), hell = m('#f1ead2'), bx = -10.3;
  q.setze(creme, bx, 7.4, z - 2, 10.1, 14.8, 4);
  q.setze(m('#8a4a38'), bx, 15, z - 1.8, 10.4, 0.5, 5); q.setze(schnee, bx, 15.35, z - 1.8, 10.4, 0.22, 5);
  for (let s = 1; s < 5; s++) {
    const y = 1.95 + s * 2.85;
    [-4.2, -0.9, 0.6, 2.2].forEach((k, i) => { q.setze(hell, bx + k, y, z + 0.03, 1, 1.7, 0.1); q.setze((i + s) % 3 ? warm : dunkelglas, bx + k, y, z + 0.08, 0.78, 1.46, 0.08); q.setze(hell, bx + k, y, z + 0.13, 0.05, 1.46, 0.03); q.setze(schnee, bx + k, y - 0.88, z + 0.15, 1.05, 0.09, 0.24); });
    const rund = netz(scene, new T.CylinderGeometry(1.15, 1.15, 0.85, 22, 1, false, -Math.PI / 2, Math.PI), creme, bx - 2.5, y - 0.75, z);
    rund.scale.z = 0.85;
    const deckel = netz(scene, new T.CylinderGeometry(1.18, 1.18, 0.1, 22, 1, false, -Math.PI / 2, Math.PI), schnee, bx - 2.5, y - 0.28, z); deckel.scale.z = 0.85;
    q.setze((s % 2) ? warm : dunkelglas, bx - 2.5, y, z + 0.06, 1.1, 1.7, 0.08);
    q.setze(hell, bx + 3.9, y, z + 0.04, 1.7, 1.9, 0.12); q.setze(m('#8d8a74'), bx + 3.9, y, z + 0.09, 1.5, 1.7, 0.08); q.setze(s % 2 ? dunkelglas : warm, bx + 3.9, y + 0.1, z + 0.12, 0.9, 1.2, 0.05); q.setze(creme, bx + 3.9, y - 0.62, z + 0.15, 1.6, 0.5, 0.1); q.setze(schnee, bx + 3.9, y - 0.34, z + 0.17, 1.6, 0.07, 0.16);
  }
  q.setze(m('#6b3a2a'), bx + 1.9, 1.35, z + 0.05, 5.6, 2.5, 0.12);
  for (const k of [0, 1.8, 3.6]) q.setze(warm, bx + k, 1.4, z + 0.12, 1.5, 2, 0.06);
  const markise = netz(scene, new T.BoxGeometry(5.7, 0.1, 1.3), m('#e08a2c'), bx + 1.9, 2.75, z + 0.65); markise.rotation.x = 0.32;
  const belag = netz(scene, new T.BoxGeometry(5.7, 0.09, 0.9), schnee, bx + 1.9, 2.9, z + 0.5); belag.rotation.x = 0.32;
  netz(scene, new T.PlaneGeometry(5.2, 0.62), leuchtbild(leinwand(1024, 122, x => { x.fillStyle = '#b53325'; x.font = '700 112px Text, sans-serif'; x.textAlign = 'center'; x.letterSpacing = '22px'; x.fillText('GASTSTÄTTE', 520, 100, 1000); })), bx + 1.9, 3.5, z + 0.1).castShadow = false;
  const rotholz = m('#b32d2a');
  for (let i = 0; i < 3; i++) { const tx = bx + 0.2 + i * 1.7; netz(scene, new T.CylinderGeometry(0.34, 0.34, 0.05, 16), rotholz, tx, 0.75, z + 1.55); q.setze(rotholz, tx, 0.37, z + 1.55, 0.07, 0.74, 0.07); netz(scene, new T.CylinderGeometry(0.32, 0.32, 0.07, 16), schnee, tx, 0.81, z + 1.55); for (const s of [-1, 1]) { q.setze(rotholz, tx + s * 0.55, 0.44, z + 1.55, 0.36, 0.05, 0.36); q.setze(rotholz, tx + s * 0.72, 0.7, z + 1.55, 0.05, 0.5, 0.36); q.setze(rotholz, tx + s * 0.55, 0.22, z + 1.55, 0.3, 0.44, 0.05); } }
  // Ganz links das rote Haus
  q.setze(m('#b8503c'), -20.5, 7, z - 2, 10, 14, 4); q.setze(schnee, -20.5, 14.1, z - 2, 10.2, 0.3, 4.3);
  for (let s = 0; s < 5; s++) for (let i = 0; i < 4; i++) q.setze((i + s) % 3 ? warm : dunkelglas, -24 + i * 2.3, 1.9 + s * 2.75, z + 0.04, 1, 1.5, 0.1);

  q.setze(m(0xbccbea), 0, 0.03, -1.1, 60, 0.12, 3.4);
  kahlbaum(q, -4.3, 0.1, 6.2, 3); kahlbaum(q, 7.4, 0.1, 6.6, 5); kahlbaum(q, -14.5, 0.1, 6.4, 8);
  // Verteilerkasten am Gehweg
  q.setze(m('#d6d8d6'), 4.4, 0.62, -0.5, 0.85, 1.2, 0.4); q.setze(schnee, 4.4, 1.27, -0.5, 0.92, 0.12, 0.46);
  q.fertig();
  fahrrad(scene, -5.9, -2.5, 0x2f7fb8, 0.1); fahrrad(scene, -5.7, -2.1, 0x44474f, 0.15);
  auto(scene, 9.6, 2.1, 0xe9ebf0, 0.02);
  laterne(scene, -2.9, -0.35);
  laterne(scene, 6.1, -0.2);
  return {
    scene, bewege: schneefall(scene), massstab: 0.82, tropisch: false,
    park: { ort: v(-6.7, 0, 1.6), blick: 0.06 }, santa: v(1.25, 0, -1.2), santaBlick: -1.15,
    ziele: [v(-0.62, 0.24, -3.05), v(0.1, 0.24, -2.8), v(0.72, 0.24, -3.1), v(-0.2, 0.74, -3)], quelle: null,
    kamera: { weit: [v(-3, 4.6, 17), v(-4.2, 4, -2)], land: [v(-4.2, 3.4, 13.6), v(-3.7, 2.9, -1)], nah: [v(2.4, 2.3, 5.8), v(0.1, 1.65, -3)] },
  };
}

// Langer heller Plattenbau mit roten und blauen Streifen, hinten der Fernsehturm
function plattenbau({ nummer = '' }) {
  const scene = grundszene('winter'), q = new Quader(scene), z = -4, li = -7.4, re = 26, b = re - li, st = 2.75, etagen = 6, h = etagen * st + 0.7;
  boden(scene, paletten.winter.boden);
  fernsicht(q, scene);
  const beton = m('#c4c0b8'), sockel = m('#e9e8e2'), fuge = m('#8f8c8a'), rahmen = m('#f4f4f1'), rot = m('#b9382f'), blau = m('#2d4f9e');
  q.setze(beton, li + b / 2, h / 2, z - 2.5, b, h, 5);
  q.setze(sockel, li + b / 2, 1.6, z + 0.03, b + 0.04, 3.2, 0.1);
  q.setze(m('#77747a'), li + b / 2, h + 0.05, z - 2.3, b + 0.3, 0.26, 5.2); q.setze(schnee, li + b / 2, h + 0.28, z - 2.3, b + 0.3, 0.24, 5.2);
  for (let s = 1; s < etagen; s++) q.setze(fuge, li + b / 2, 0.45 + s * st, z + 0.02, b, 0.035, 0.05);
  // Wechsel aus breiten und schmalen Fenstern
  const achsen = [[-6, 1.35], [-4.15, 0.72], [-2.5, 0.72], [2.5, 0.72], [4.15, 0.72], [6, 1.35], [8.6, 1.35], [10.5, 0.72], [12.1, 0.72], [14, 1.35], [16.6, 1.35], [18.5, 0.72], [20.1, 0.72], [22, 1.35]];
  for (let s = 0; s < etagen; s++) for (const [i, [x, w]] of achsen.entries()) {
    const y = 1.95 + s * st, an = (i * 5 + s * 3) % 7 < 4;
    q.setze(rahmen, x, y, z + 0.06, w + 0.14, 1.5, 0.12); q.setze(an ? warm : dunkelglas, x, y, z + 0.1, w, 1.36, 0.1);
    if (w > 1) q.setze(rahmen, x + 0.14, y, z + 0.16, 0.06, 1.36, 0.03);
    q.setze(schnee, x, y - 0.8, z + 0.16, w + 0.2, 0.08, 0.22);
    if (an && (i + s) % 4 === 0) for (let k = 0; k < 5; k++) q.setze(leucht([0xff6a55, 0xffd27a, 0x8fd0ff][k % 3], 1.8), x - w / 2 + 0.1 + k * (w - 0.2) / 4, y + 0.5 - Math.sin(k * 0.8) * 0.12, z + 0.18, 0.06, 0.06, 0.04);
  }
  // Treppenhaus über dem Eingang
  for (let s = 1; s < etagen; s++) { q.setze(rahmen, 0, 0.7 + s * st + 0.4, z + 0.06, 1.5, 1.5, 0.12); q.setze(warm, 0, 0.7 + s * st + 0.4, z + 0.1, 1.34, 1.34, 0.1); q.setze(rahmen, 0, 0.7 + s * st + 0.4, z + 0.16, 0.06, 1.34, 0.03); }
  for (const x of [-3.32, 3.32, 11.3, 19.3]) q.setze(rot, x, 3.2 + 1.75 * st, z + 0.08, 0.17, 3.5 * st, 0.16);
  for (const x of [-5.1, 5.1]) q.setze(rot, x, 3.2 + 1.2 * st, z + 0.08, 0.14, 2.4 * st, 0.14);
  q.setze(blau, li + 0.16, h / 2, z + 0.08, 0.32, h, 0.2); q.setze(blau, 7.3, h / 2, z + 0.08, 0.26, h, 0.18);
  // Eingang mit Betonvordach
  q.setze(m('#54585f'), 0, 1.5, z + 0.1, 2.3, 2.9, 0.14);
  q.setze(rot, -0.32, 1.3, z + 0.18, 1.2, 2.3, 0.08); q.setze(warm, -0.32, 1.75, z + 0.23, 0.86, 1.1, 0.04);
  q.setze(warm, 0.72, 1.3, z + 0.18, 0.62, 2.3, 0.06); q.setze(warm, 0, 2.66, z + 0.18, 2.05, 0.34, 0.06);
  q.setze(mat.gold, 0.16, 1.15, z + 0.25, 0.05, 0.34, 0.06);
  q.setze(m('#c9c7c1'), 0, 3.08, z + 0.75, 2.9, 0.18, 1.5); q.setze(schnee, 0, 3.25, z + 0.75, 2.9, 0.18, 1.5);
  q.setze(stein, 0, 0.1, z + 0.9, 2.6, 0.2, 1.7);
  if (nummer) { const n = netz(scene, new T.PlaneGeometry(0.42, 0.42), nummernschild(nummer), 1.5, 2.2, z + 0.12); n.castShadow = false; }
  kranz(scene, -0.32, 1.72, z + 0.32, 0.28);
  const l = new T.PointLight(0xffbf66, 15, 9, 1.7); l.position.set(0, 2.7, z + 1.7); scene.add(l);
  for (const s of [-1, 1]) tanne(scene, s * 1.85, z + 0.85, 1.5, true);
  q.setze(m(0xbccbea), 0, 0.03, -1.1, 60, 0.12, 3.4);
  kahlbaum(q, -5.6, -0.2, 7, 4); kahlbaum(q, 6.4, -0.2, 7.4, 6); kahlbaum(q, 13.5, -0.2, 7, 9); kahlbaum(q, -11.5, -0.4, 6.4, 2);
  q.fertig();
  // Fahrradbügel mit Rädern, ein eingeschneites Auto
  const stahl = m(0xb9c0ca, { metalness: 0.7, roughness: 0.3 });
  for (const x of [3.1, 3.9, 4.7]) { const bg = netz(scene, new T.TorusGeometry(0.36, 0.03, 8, 18, Math.PI), stahl, x, 0.42, -2.3); bg.rotation.y = 1.3; }
  fahrrad(scene, 3.35, -2.25, 0xb23a48, 1.25); fahrrad(scene, 4.2, -2.3, 0x2f7f8a, 1.4); fahrrad(scene, 5, -2.25, 0x3a3d46, 1.2);
  auto(scene, 10.4, 0.9, 0x5f93b8, 0.02);
  laterne(scene, -4.4, -0.2);
  laterne(scene, 7.6, -0.2);
  return {
    scene, bewege: schneefall(scene), massstab: 0.82, tropisch: false,
    park: { ort: v(-1.6, 0, 2.5), blick: 0.2 }, santa: v(-0.3, 0, 0.75), santaBlick: -1.2,
    ziele: [], quelle: v(0, 1.2, -3.2),
    kamera: { weit: [v(-3, 4.6, 17), v(0, 4, -2)], nah: [v(1.6, 2.9, 9.8), v(-0.5, 1.7, -0.6)] },
  };
}

// Rote Dachpfannen in Reihen
function ziegeltextur() {
  const t = leinwand(256, 256, x => {
    x.fillStyle = '#8f3f2a'; x.fillRect(0, 0, 256, 256);
    for (let r = 0; r < 4; r++) for (let i = 0; i < 4; i++) {
      x.fillStyle = ['#c9654a', '#c05c41', '#d07053', '#b9563d'][(i * 3 + r * 5) % 4];
      x.beginPath(); x.roundRect(i * 64 + 3, r * 64 - 8, 58, 66, [0, 0, 16, 16]); x.fill();
      x.fillStyle = 'rgba(255,225,200,.2)'; x.fillRect(i * 64 + 12, r * 64, 9, 46);
    }
  });
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.repeat.set(9, 4);
  return t;
}

// Tischläufer mit Blumen, Lochblech und rote Sitzkissen
function laeufer() {
  return leinwand(512, 128, x => {
    x.fillStyle = '#fbf7f4'; x.fillRect(0, 0, 512, 128);
    for (let i = 0; i < 17; i++) {
      const px = 18 + i * 30, py = 28 + (i * 47) % 78, gr = 8 + (i * 5) % 7;
      x.fillStyle = '#5f8f55';
      for (const w of [0.6, 2.7]) { x.beginPath(); x.ellipse(px + Math.cos(w + i) * gr * 1.6, py + Math.sin(w + i) * gr * 1.6, gr * 0.9, gr * 0.36, w + i, 0, 7); x.fill(); }
      x.fillStyle = i % 3 ? '#e0568f' : '#b9a3c4';
      for (let k = 0; k < 5; k++) { const w = k * 1.257 + i; x.beginPath(); x.arc(px + Math.cos(w) * gr * 0.62, py + Math.sin(w) * gr * 0.62, gr * 0.58, 0, 7); x.fill(); }
      x.fillStyle = '#f3c64f'; x.beginPath(); x.arc(px, py, gr * 0.32, 0, 7); x.fill();
    }
  });
}
function lochblech(rx) {
  const t = leinwand(256, 128, x => {
    x.fillStyle = '#d8cdbd'; x.fillRect(0, 0, 256, 128);
    for (let i = 0; i < 12; i++) for (let j = 0; j < 4; j++) x.clearRect(12 + i * 21, 16 + j * 27, 7, 7);
  });
  t.wrapS = T.RepeatWrapping; t.repeat.set(rx, 1);
  return new T.MeshStandardMaterial({ map: t, alphaTest: 0.5, side: T.DoubleSide, roughness: 0.6 });
}

function baueTerrasse(ziel, q) {
  const links = -5.05, rechts = 1.4, vorne = 4.35, hoch = 0.95, mitte = -1.75, breit = rechts - links;
  const diele = [m('#6b4a38'), m('#7a5642')], stahl = m(0xb9c0ca, { metalness: 0.7, roughness: 0.3 }), balken = m('#a35f34'), schiefer = m('#34363d'), teak = m('#8f5530'), weiss = m(0xffffff, { roughness: 0.4 });
  q.setze(m('#e9e2d6'), links + breit / 2, hoch - 0.2, vorne / 2, breit, 0.22, vorne - 0.04);
  for (let i = 0; i < 17; i++) q.setze(diele[i % 2], links + breit / 2, hoch - 0.05, 0.16 + i * 0.257, breit, 0.1, 0.24);
  // Schnee nur am Rand, der Rest ist gefegt
  q.setze(schnee, links + breit / 2, hoch + 0.03, vorne - 0.12, breit, 0.1, 0.24);

  // Geländer aus Lochblech mit Edelstahlrohr
  const rohr = (x, z, l, quer) => { const n = netz(ziel, new T.CylinderGeometry(0.05, 0.05, l, 10), stahl, x, hoch + 1.02, z); n.rotation[quer ? 'z' : 'x'] = Math.PI / 2; };
  netz(ziel, new T.PlaneGeometry(breit - 0.1, 0.72), lochblech(4), links + breit / 2, hoch + 0.5, vorne);
  const seite = netz(ziel, new T.PlaneGeometry(vorne - 0.1, 0.72), lochblech(2.6), links, hoch + 0.5, vorne / 2);
  seite.rotation.y = Math.PI / 2;
  rohr(links + breit / 2, vorne, breit, true); rohr(links, vorne / 2, vorne, false);
  for (let i = 0; i < 5; i++) q.setze(stahl, links + i * breit / 4, hoch + 0.5, vorne, 0.07, 1.02, 0.07);
  q.setze(stahl, links, hoch + 0.5, vorne / 2, 0.07, 1.02, 0.07);

  // Holzbalken mit Lichterkette und drehendem Windspiel
  for (const x of [links + 0.1, rechts - 0.1]) q.setze(balken, x, 2.55, vorne - 0.18, 0.2, 3.2, 0.2);
  q.setze(balken, links + breit / 2, 4.2, vorne - 0.18, breit + 0.5, 0.24, 0.22);
  q.setze(schnee, links + breit / 2, 4.38, vorne - 0.18, breit + 0.5, 0.14, 0.26);
  // Sparren vom Balken bis aufs Hausdach, dazu das Geländer rechts
  for (let i = 0; i < 6; i++) { const x = links + 0.1 + i * (breit - 0.2) / 5; q.setze(balken, x, 4.24, 1.85, 0.13, 0.16, 4.7); q.setze(schnee, x, 4.35, 1.85, 0.15, 0.07, 4.7); }
  const seite2 = netz(ziel, new T.PlaneGeometry(vorne - 0.1, 0.72), lochblech(2.6), rechts, hoch + 0.5, vorne / 2);
  seite2.rotation.y = Math.PI / 2;
  rohr(rechts, vorne / 2, vorne, false);
  q.setze(stahl, rechts, hoch + 0.5, vorne / 2, 0.07, 1.02, 0.07);
  const punkte = Array.from({ length: 9 }, (_, i) => v(links + 0.1 + i * (breit - 0.2) / 8, i % 2 ? 3.8 : 4.06, vorne - 0.05));
  lichterkette(ziel, punkte, 34, [0xffd27a]);
  const spiel = new T.Group();
  spiel.position.set(-3.5, 3.95, vorne - 0.05);
  const ringe = [0, 1, 2].map(i => {
    const g = new T.Group();
    for (const k of [0.17, 0.12, 0.07]) netz(g, new T.TorusGeometry(k, 0.013, 6, 28), stahl, 0, 0, 0);
    netz(g, new T.OctahedronGeometry(0.045), leucht(0x9be04a, 1.2), 0, 0, 0);
    g.position.y = -0.25 - i * 0.37;
    spiel.add(g);
    return g;
  });
  netz(spiel, new T.CylinderGeometry(0.006, 0.006, 1.2, 4), stahl, 0, -0.5, 0);
  ziel.add(spiel);

  // Große Glastür zum Wohnzimmer
  q.setze(teak, mitte + 0.35, 2.2, 0.05, 3.5, 2.44, 0.12);
  for (const s of [-1, 1]) { q.setze(warm, mitte + 0.35 + s * 0.85, 2.2, 0.1, 1.52, 2.2, 0.08); q.setze(teak, mitte + 0.35 + s * 0.85, 2.2, 0.15, 0.05, 2.2, 0.03); }
  const licht = new T.PointLight(0xffc070, 16, 9, 1.6);
  licht.position.set(mitte, 3.1, 2.4);
  ziel.add(licht);

  // Tisch: Schieferplatte mit Holzrand, Läufer, Teller, Servietten, Kerzen
  const tz = 2.35, ty = hoch + 0.68;
  q.setze(teak, mitte, ty, tz, 3.9, 0.09, 1.35);
  q.setze(schiefer, mitte, ty + 0.03, tz, 3.66, 0.06, 1.12);
  for (const s of [-1, 1]) for (const k of [-1, 1]) q.setze(stahl, mitte + s * 1.8, hoch + 0.33, tz + k * 0.55, 0.09, 0.66, 0.09);
  const decke = netz(ziel, new T.PlaneGeometry(3.95, 0.52), m(0xffffff, { map: laeufer() }), mitte, ty + 0.068, tz);
  decke.rotation.x = -Math.PI / 2;
  const blau = m('#27489c'), sonnengelb = m('#f0b92e');
  for (const x of [-1.35, -0.1, 1.15]) for (const k of [-1, 1]) {
    netz(ziel, new T.CylinderGeometry(0.17, 0.13, 0.03, 20), weiss, mitte + x, ty + 0.08, tz + k * 0.41);
    q.setze(blau, mitte + x, ty + 0.115, tz + k * 0.41, 0.2, 0.035, 0.06, 0.5);
    netz(ziel, new T.ConeGeometry(0.05, 0.2, 7), k > 0 ? blau : sonnengelb, mitte + x + 0.25, ty + 0.17, tz + k * 0.36);
  }
  for (const x of [-0.72, 0.62]) {
    netz(ziel, new T.CylinderGeometry(0.035, 0.035, 0.22, 10), mat.rot, mitte + x, ty + 0.18, tz);
    const f = netz(ziel, new T.SphereGeometry(0.035, 8, 8), leucht(0xffc24d, 3), mitte + x, ty + 0.33, tz); f.scale.y = 1.7; f.castShadow = false;
  }
  // Blumenstrauß, rote und silberne Mühle, Ketchup
  netz(ziel, new T.CylinderGeometry(0.08, 0.06, 0.2, 12), m(0xbfe0e8, { roughness: 0.15 }), mitte, ty + 0.17, tz);
  const farben = [m('#e8609a'), m('#f2a3c0'), m('#d63a3a'), sonnengelb, nadel];
  for (let i = 0; i < 13; i++) netz(ziel, new T.SphereGeometry(0.06 + (i % 3) * 0.015, 9, 7), farben[i % 5], mitte + Math.cos(i * 2.4) * 0.03 * Math.sqrt(i) * 1.4, ty + 0.33 + (13 - i) * 0.014, tz + Math.sin(i * 2.4) * 0.03 * Math.sqrt(i) * 1.4);
  netz(ziel, new T.CylinderGeometry(0.04, 0.05, 0.28, 12), mat.rot, mitte + 0.28, ty + 0.21, tz + 0.1);
  netz(ziel, new T.CylinderGeometry(0.04, 0.05, 0.28, 12), stahl, mitte + 0.4, ty + 0.21, tz - 0.06);
  netz(ziel, new T.CylinderGeometry(0.035, 0.06, 0.24, 12), m('#a3161d'), mitte - 0.3, ty + 0.19, tz - 0.1);

  // Holzbank mit roten Kissen, zwei Stühle an den Enden
  q.setze(teak, mitte, hoch + 0.36, 1.25, 3.6, 0.08, 0.6);
  q.setze(teak, mitte, hoch + 0.82, 0.98, 3.6, 0.3, 0.07);
  for (const s of [-1, 1]) q.setze(teak, mitte + s * 1.7, hoch + 0.45, 1.05, 0.09, 0.9, 0.09);
  const kissen = [m('#b5202f'), m('#8f1828'), m('#c93a45')];
  for (let i = 0; i < 6; i++) q.setze(kissen[i % 3], mitte - 1.45 + i * 0.58, hoch + 0.46, 1.27, 0.55, 0.13, 0.58);
  for (const s of [-1, 1]) {
    const x = mitte + s * 2.4;
    q.setze(schiefer, x, hoch + 0.42, tz, 0.55, 0.05, 0.55); q.setze(schiefer, x + s * 0.32, hoch + 0.85, tz, 0.05, 0.85, 0.55, 0, -s * 0.16);
    for (const k of [-1, 1]) { q.setze(teak, x, hoch + 0.66, tz + k * 0.31, 0.55, 0.05, 0.07); q.setze(stahl, x - s * 0.22, hoch + 0.32, tz + k * 0.3, 0.05, 0.64, 0.05); q.setze(stahl, x + s * 0.24, hoch + 0.32, tz + k * 0.3, 0.05, 0.64, 0.05); }
  }
  // Blumenampel neben der Tür, Topf in der Ecke
  const korb = m('#8a5a36');
  netz(ziel, new T.CylinderGeometry(0.006, 0.006, 0.7, 4), stahl, -4.55, 3.0, 0.75);
  netz(ziel, new T.SphereGeometry(0.27, 14, 8, 0, 7, Math.PI / 2, Math.PI / 2), korb, -4.55, 2.68, 0.75);
  netz(ziel, new T.CylinderGeometry(0.27, 0.2, 0.36, 14), m('#b5623c'), -4.6, hoch + 0.18, 3.7);
  for (let i = 0; i < 9; i++) { netz(ziel, new T.SphereGeometry(0.11, 8, 6), i % 3 ? nadel : farben[i % 5], -4.55 + Math.cos(i * 2.4) * 0.2, 2.74 + (i % 3) * 0.05, 0.75 + Math.sin(i * 2.4) * 0.2); netz(ziel, new T.SphereGeometry(0.13, 8, 6), i % 4 ? nadel : farben[i % 5], -4.6 + Math.cos(i * 2.4) * 0.2, hoch + 0.45 + (i % 3) * 0.1, 3.7 + Math.sin(i * 2.4) * 0.2); }

  return {
    tuer: v(mitte + 0.35, hoch + 0.7, 0.4),
    santa: v(0.05, hoch, 3.45), santaBlick: -1.6,
    ziele: [v(mitte - 1.35, ty + 0.1, tz - 0.05), v(mitte + 1.4, ty + 0.1, tz - 0.15), v(mitte - 1.0, hoch + 0.53, 1.25), v(mitte + 0.75, hoch + 0.53, 1.25)],
    kamera: [v(-1.15, 4.5, 8.4), v(-1.5, 1.85, 1.9)],
    bewege: t => ringe.forEach((g, i) => { g.rotation.y = t * (i % 2 ? -1.3 : 1.1) + i; }),
  };
}

function hausszene() {
  const scene = grundszene('winter'), q = new Quader(scene);
  boden(scene, paletten.winter.boden);
  // Haus am Hang: Untergeschoss zum Garten, Erdgeschoss mit Balkon, Dachgeschoss mit Gaube.
  // Alles ab Erdgeschoss hängt in einer Gruppe, die um die Höhe des Untergeschosses angehoben ist.
  const U = 2.35, haus = new T.Group(), qh = new Quader(haus);
  haus.position.y = U;
  scene.add(haus);
  const wand = m('#f4f1ea'), sockel = m('#c99a52'), ziegel = m('#b9573a'), altholz = m('#5a3a28'), bretter = m('#7b5034'), laden = m('#6d2b2a'), mauer = m('#a39a8d');
  qh.setze(wand, 0, 1.8, -3, 10, 3.6, 6);
  const giebel = new T.Shape([new T.Vector2(-3, 0), new T.Vector2(3, 0), new T.Vector2(0, 3)]);
  const gg = new T.ExtrudeGeometry(giebel, { depth: 10, bevelEnabled: false });
  gg.rotateY(Math.PI / 2); gg.translate(-5, 3.6, -3);
  netz(haus, gg, wand, 0, 0, 0);
  // Auf der Dachschräge: s = Abstand vom First nach unten, first = vordere Seite
  const schraege = (x, s, hoch) => v(x, 6.74 - s * Math.SQRT1_2 + hoch * Math.SQRT1_2, -3 + s * Math.SQRT1_2 + hoch * Math.SQRT1_2);
  const aufDach = (geo, material, x, s, hoch, seite = 1) => {
    const o = schraege(x, s, hoch), n = netz(haus, geo, material, o.x, o.y, seite > 0 ? o.z : -6 - o.z);
    n.rotation.x = seite * Math.PI / 4;
    return n;
  };
  const pfannen = m(0xffffff, { map: ziegeltextur() });
  for (const seite of [1, -1]) {
    aufDach(new T.BoxGeometry(11.1, 0.22, 5.05), pfannen, 0, 2.4, 0, seite);
    aufDach(new T.BoxGeometry(11.15, 0.3, 1.15), schnee, 0, 0.62, 0.14, seite);
    aufDach(new T.BoxGeometry(11.15, 0.2, 0.42), schnee, 0, 4.72, 0.16, seite);
  }
  // Liegengebliebener Schnee auf den Ziegeln
  [[-4.5, 1.5, 0.95], [-3.4, 1.35, 0.8], [1.5, 1.4, 1.1], [4.2, 1.45, 1.1], [-4.6, 4.2, 0.85], [0.3, 4.3, 1.2], [2.8, 4.2, 1]].forEach(([x, w, r]) => { const f = aufDach(new T.SphereGeometry(1, 16, 8), schnee, x, w, 0.1); f.scale.set(r, 0.13, 0.48); });
  qh.setze(schnee, 0, 6.88, -3, 11.1, 0.34, 0.75);
  // Gaube mit Holzverkleidung
  qh.setze(altholz, -1.2, 5.12, -1.6, 3.7, 1.3, 1.75);
  for (let i = 0; i < 15; i++) qh.setze(i % 2 ? bretter : altholz, -2.93 + i * 0.247, 5.12, -0.71, 0.22, 1.28, 0.05);
  for (const x of [-1.85, -0.55]) {
    qh.setze(wand, x, 5.17, -0.67, 0.92, 0.98, 0.06); qh.setze(warm, x, 5.17, -0.63, 0.78, 0.84, 0.05);
    qh.setze(wand, x, 5.17, -0.59, 0.05, 0.84, 0.04); qh.setze(wand, x, 5.25, -0.59, 0.78, 0.05, 0.04);
  }
  for (const [material, hoch, dick] of [[pfannen, 5.86, 0.12], [schnee, 5.99, 0.18]]) netz(haus, new T.BoxGeometry(4.1, dick, 2.1), material, -1.2, hoch, -1.42).rotation.x = 0.16;
  // Dachfenster
  for (const [x, w, b, h] of [[-4, 2.9, 0.75, 0.95], [1.75, 2.7, 1.05, 1.35]]) {
    aufDach(new T.BoxGeometry(b + 0.2, 0.16, h + 0.2), m('#6f7480'), x, w, 0.14);
    aufDach(new T.BoxGeometry(b, 0.06, h), warm, x, w, 0.23).castShadow = false;
  }
  // Heller Kamin
  const kx = 3;
  qh.setze(m('#d9d0bf'), kx, 7.1, -3, 1.15, 2.4, 1.05);
  qh.setze(stein, kx, 8.36, -3, 1.4, 0.2, 1.3);
  qh.setze(schnee, kx - 0.6, 8.52, -3, 0.22, 0.16, 1.3);
  qh.setze(schnee, kx + 0.6, 8.52, -3, 0.22, 0.16, 1.3);
  for (const s of [-1, 1]) qh.setze(schnee, kx, 8.52, -3 + s * 0.55, 1.4, 0.16, 0.2);
  qh.setze(m(0x120f14), kx, 8.45, -3, 0.95, 0.04, 0.85);
  const terrasse = baueTerrasse(haus, qh);
  // Gartenseite: Fenster mit Läden neben der Terrasse, die Haustür liegt auf der anderen Seite
  const fx = 3.25;
  qh.setze(altholz, fx, 2.1, 0.04, 1.45, 1.4, 0.1);
  qh.setze(warm, fx, 2.1, 0.08, 1.25, 1.2, 0.08);
  qh.setze(altholz, fx, 2.1, 0.13, 0.07, 1.2, 0.05); qh.setze(altholz, fx, 2.1, 0.13, 1.25, 0.07, 0.05);
  qh.setze(schnee, fx, 1.38, 0.18, 1.6, 0.13, 0.36);
  for (const s of [-1, 1]) { qh.setze(laden, fx + s * 1.02, 2.1, 0.06, 0.52, 1.4, 0.08); for (let i = 0; i < 6; i++) qh.setze(altholz, fx + s * 1.02, 1.6 + i * 0.2, 0.11, 0.42, 0.04, 0.03); }
  const schein = new T.PointLight(0xffbf66, 12, 8, 1.7);
  schein.position.set(fx, 2.8, 1.5);
  haus.add(schein);
  qh.fertig();

  // Untergeschoss mit Ausgang unter dem Balkon
  const decke = U + 0.95;
  q.setze(sockel, 0, decke / 2, -3, 10.06, decke, 6.06);
  q.setze(stein, 0, 0.14, -3, 10.2, 0.28, 6.2);
  q.setze(wand, 0, decke, 0.04, 10.12, 0.12, 0.1);
  const kellerfenster = (x, b) => {
    q.setze(altholz, x, 1.65, 0.06, b + 0.2, 1.3, 0.1); q.setze(warm, x, 1.65, 0.1, b, 1.1, 0.08);
    q.setze(altholz, x, 1.65, 0.15, 0.06, 1.1, 0.04); q.setze(schnee, x, 0.98, 0.18, b + 0.3, 0.1, 0.3);
  };
  kellerfenster(-3.9, 1.1); kellerfenster(3.25, 1.3);
  q.setze(altholz, -1.75, 1.32, 0.06, 1.35, 2.4, 0.12);
  q.setze(m('#7a4527'), -1.75, 0.7, 0.12, 1.12, 0.95, 0.08);
  q.setze(warm, -1.75, 1.8, 0.12, 1.12, 1.15, 0.08);
  q.setze(altholz, -1.75, 1.8, 0.17, 0.06, 1.15, 0.03);
  netz(scene, new T.SphereGeometry(0.05, 10, 8), mat.gold, -1.3, 1.12, 0.22);
  const unten = new T.PointLight(0xffb95e, 16, 9, 1.6);
  unten.position.set(-1.75, 2.5, 2.2);
  scene.add(unten);
  // Stützen tragen den Balkon, darunter Pflaster und Brennholz
  for (const x of [-4.85, -1.82, 1.2]) { q.setze(m('#a35f34'), x, decke / 2 - 0.1, 4.1, 0.24, decke - 0.2, 0.24); q.setze(stein, x, 0.14, 4.1, 0.44, 0.28, 0.44); }
  q.setze(m('#8f5530'), -1.82, decke - 0.26, 4.1, 6.4, 0.24, 0.2);
  q.setze(m('#a9a49c'), -1.82, 0.04, 2.1, 6.4, 0.1, 4.2);
  const scheit = new T.CylinderGeometry(0.13, 0.13, 0.7, 9);
  scheit.rotateX(Math.PI / 2);
  for (let i = 0; i < 18; i++) netz(scene, scheit, i % 3 ? bretter : m('#c79a6a'), 0.05 + (i % 6) * 0.24 + (Math.floor(i / 6) % 2) * 0.12, 0.24 + Math.floor(i / 6) * 0.23, 0.6);
  lichterkette(scene, [v(-4.95, decke - 0.3, 4.3), v(-3.4, decke - 0.6, 4.32), v(-1.82, decke - 0.34, 4.3), v(-0.3, decke - 0.6, 4.32), v(1.3, decke - 0.3, 4.3)], 26, [0xffd27a, 0xff7a5c, 0x9fd4ff]);
  // Garten: Trittsteine zum Tor, verschneite Beete
  for (let i = 0; i < 6; i++) { const t = netz(scene, new T.CylinderGeometry(0.42, 0.46, 0.09, 9), stein, -1.5 + i * 0.75 + Math.sin(i * 2) * 0.12, 0.05, 4.9 + i * 0.6); t.scale.z = 0.75; }
  for (const [x, z] of [[-5.2, 6.3], [-2.9, 6.5]]) { q.setze(altholz, x, 0.2, z, 1.9, 0.4, 1.1); q.setze(schnee, x, 0.43, z, 1.75, 0.14, 0.95); for (let i = 0; i < 4; i++) netz(scene, new T.SphereGeometry(0.17, 9, 7), nadel, x - 0.6 + i * 0.4, 0.58, z + (i % 2 ? 0.2 : -0.2)); }

  // Der Hang steigt neben dem Haus bis zur Straße auf der anderen Seite an
  const strasse = decke, hangtiefe = 7;
  const hang = z => strasse * Math.min(1, Math.max(0, (0.4 - z) / hangtiefe));
  const winkel = Math.atan(strasse / hangtiefe), weiss = m(paletten.winter.boden, { roughness: 1 });
  const flaeche = netz(scene, new T.PlaneGeometry(120, hangtiefe / Math.cos(winkel)), weiss, 0, strasse / 2, 0.4 - hangtiefe / 2);
  flaeche.rotation.x = -Math.PI / 2 + winkel; flaeche.castShadow = false;
  const plateau = netz(scene, new T.PlaneGeometry(160, 70), weiss, 0, strasse, 0.4 - hangtiefe - 35);
  plateau.rotation.x = -Math.PI / 2; plateau.castShadow = false;
  // Gekreuzter Holzzaun auf einer niedrigen Mauer, in der Mitte offen
  for (const s of [-1, 1]) {
    const mitte = s * 5.5 + 2.6, zz = 8.6;
    q.setze(mauer, mitte, 0.25, zz, 8.4, 0.5, 0.36);
    q.setze(schnee, mitte, 0.54, zz, 8.5, 0.1, 0.44);
    for (const h of [0.78, 1.18]) q.setze(altholz, mitte, h, zz, 8.3, 0.06, 0.05);
    for (let i = 0; i < 22; i++) for (const k of [-1, 1]) q.setze(bretter, mitte - 4 + i * 0.38, 0.98, zz + k * 0.05, 0.075, 1.05, 0.06, 0, k * 0.5);
    q.setze(mauer, s * 1.35 + 2.6, 0.75, zz, 0.38, 1.5, 0.42); q.setze(schnee, s * 1.35 + 2.6, 1.56, zz, 0.46, 0.14, 0.5);
  }
  q.setze(m('#8f98a8'), 3.95, 1.05, 8.84, 0.34, 0.42, 0.12);
  // Nachbarhäuser am Hang
  for (const [x, z, b, dreh] of [[-15.5, -9, 6, 0.25], [16, -8, 7, -0.2]]) {
    const n = new T.Group(), qn = new Quader(n);
    qn.setze(wand, 0, 2.4, 0, b, 4.8, 7);
    const gf = new T.ExtrudeGeometry(new T.Shape([new T.Vector2(-b / 2, 0), new T.Vector2(b / 2, 0), new T.Vector2(0, b * 0.45)]), { depth: 7, bevelEnabled: false });
    netz(n, gf, wand, 0, 4.8, -3.5);
    const w = Math.atan(0.9), l = b / 2 / Math.cos(w) + 0.5;
    for (const s of [-1, 1]) for (const [material, h, d] of [[ziegel, 0.1, 0.2], [schnee, 0.3, 0.2]]) qn.setze(material, s * b / 4, 4.8 + b * 0.225 + h, 0.1, l, d, 7.6, 0, -s * w);
    for (const fx of [-b / 4, b / 4]) { qn.setze(warm, fx, 2, 3.52, 0.9, 1.1, 0.06); qn.setze(altholz, fx, 2, 3.56, 0.06, 1.1, 0.04); }
    qn.setze(dunkelglas, 0, 5.4, 3.52, 0.8, 0.9, 0.06);
    qn.fertig();
    n.position.set(x, hang(z) - 0.4, z); n.rotation.y = dreh;
    scene.add(n);
  }
  q.fertig();
  lichterkette(haus, [v(-5.4, 3.3, 0.6), v(-2.7, 3.07, 0.68), v(0, 3.3, 0.66), v(2.7, 3.07, 0.68), v(5.4, 3.3, 0.6)], 34, [0xffd27a, 0xff7a5c, 0x9fd4ff]);
  [[-8.6, -3.6, 4.6], [-11.4, 1, 3.8], [9, -4.6, 5], [10.6, 0, 3.8], [-11, -14, 7], [11, -15, 7], [-4, -14, 7.5], [5, -15, 8]].forEach(([x, z, h]) => { const t = new T.Group(); t.position.y = hang(z) - 0.1; scene.add(t); tanne(t, x, z, h); });
  tanne(scene, 6.9, 3.4, 3.8, true);
  // Schneemann
  for (const [y, r] of [[0.5, 0.55], [1.25, 0.4], [1.8, 0.27]]) netz(scene, new T.SphereGeometry(r, 18, 12), schnee, 4.1, y, 5.6);
  const ruebe = netz(scene, new T.ConeGeometry(0.06, 0.36, 8), leucht(0xff8a3c, 0.4), 4.05, 1.8, 5.95);
  ruebe.rotation.x = Math.PI / 2;
  netz(scene, new T.CylinderGeometry(0.2, 0.2, 0.32, 14), mat.schwarz, 4.1, 2.14, 5.6);
  netz(scene, new T.CylinderGeometry(0.33, 0.33, 0.04, 14), mat.schwarz, 4.1, 1.99, 5.6);
  const huegel = m(0xb9c8ea);
  for (const [x, z, r] of [[-26, -34, 17], [4, -44, 22], [30, -36, 18]]) netz(scene, new T.SphereGeometry(r, 24, 14), huegel, x, strasse - r * 0.5, z).castShadow = false;
  const rauch = Array.from({ length: 7 }, (_, i) => {
    const r = netz(scene, new T.SphereGeometry(0.3, 12, 9), new T.MeshStandardMaterial({ color: 0xdfe6fb, transparent: true, opacity: 0.4, depthWrite: false }), kx, 9, -3);
    r.castShadow = false; r.phase = i / 7;
    return r;
  });
  for (const o of [terrasse.tuer, terrasse.santa, ...terrasse.ziele, ...terrasse.kamera]) o.y += U;
  const fall = schneefall(scene);
  const ruhe = { rauch: 1 };
  return {
    scene, ruhe, massstab: 0.6, tropisch: false, schornstein: v(kx, 8.4 + U, -3), terrasse,
    bewege: (dt, t) => {
      fall(dt, t);
      terrasse.bewege(t);
      for (const r of rauch) {
        const p = (t * 0.16 + r.phase) % 1;
        r.position.set(kx + p * 1.5 + Math.sin(t + r.phase * 9) * 0.15, U + 8.7 + p * 3.6, -3);
        r.scale.setScalar(0.5 + p * 2);
        r.material.opacity = 0.42 * (1 - p) * ruhe.rauch;
      }
    },
    park: { ort: v(-3.4, 7.05 + U, -3), blick: 0 },
    santa: v(1.75, 7.05 + U, -2.95), santaBlick: -0.5,
    ziele: [0, 1, 2, 3].map(() => v(kx, 8.5 + U, -3)), quelle: null,
    kamera: { weit: [v(-5, 7.5, 24), v(0, 5.6, -2)], land: [v(-3.8, 7, 20), v(-0.5, 5.7, -1)], nah: [v(4.1, 9.1 + U, 3.9), v(1.45, 7.85 + U, -3)] },
  };
}

function palme(ziel, x, z, h, neigung, dreh = 0) {
  const g = new T.Group();
  const kurve = new T.CatmullRomCurve3([v(0, -0.2, 0), v(neigung * 0.25, h * 0.35, 0), v(neigung * 0.65, h * 0.7, 0), v(neigung * 1.25, h, 0)]);
  netz(g, new T.TubeGeometry(kurve, 18, 0.16, 8), m(0x8b6242), 0, 0, 0);
  const spitze = kurve.getPoint(1), blatt = m(0x2f7d4a, { side: T.DoubleSide }), blatt2 = m(0x4b9a55, { side: T.DoubleSide });
  for (let i = 0; i < 11; i++) {
    const l = 2.7 + (i % 3) * 0.3, geo = new T.PlaneGeometry(l, 0.72, 12, 2), p = geo.attributes.position;
    for (let k = 0; k < p.count; k++) {
      const q = (p.getX(k) + l / 2) / l, quer = p.getY(k);
      const breite = Math.sin(Math.PI * Math.min(1, q * 0.92 + 0.08)) * (0.75 + 0.25 * Math.cos(q * 50));
      p.setXYZ(k, q * l * 0.92, 0.55 * Math.sin(q * 2.2) - q * q * (1.5 + (i % 2) * 0.7) - Math.abs(quer) * 0.55, quer * breite);
    }
    geo.computeVertexNormals();
    const b = netz(g, geo, i % 2 ? blatt : blatt2, spitze.x, spitze.y, spitze.z);
    b.rotation.y = i * 0.571;
  }
  for (let i = 0; i < 4; i++) netz(g, new T.SphereGeometry(0.16, 10, 8), m(0x6d4526), spitze.x + Math.cos(i * 1.6) * 0.23, spitze.y - 0.2, spitze.z + Math.sin(i * 1.6) * 0.23);
  g.position.set(x, 0, z);
  g.rotation.y = dreh;
  ziel.add(g);
  // Lichterspirale um den Stamm
  const windung = [];
  for (let i = 0; i <= 40; i++) { const q = i / 40 * 0.8 + 0.05, k = kurve.getPoint(q), w = i * 0.9; windung.push(v(k.x + Math.cos(w) * 0.2, k.y, k.z + Math.sin(w) * 0.2)); }
  lichterkette(g, windung, 40, [0xffd27a]);
  return g;
}

function stupa(ziel, x, z, k) {
  const g = new T.Group(), weiss = m(0xfff6ea, { fog: false, emissive: 0xffe0c0, emissiveIntensity: 0.22 });
  netz(g, new T.CylinderGeometry(9.4, 9.8, 1.2, 40), weiss, 0, 2.6, 0);
  netz(g, new T.CylinderGeometry(8.6, 9, 1, 40), weiss, 0, 3.6, 0);
  netz(g, new T.SphereGeometry(8, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), weiss, 0, 4, 0).scale.y = 1.05;
  netz(g, new T.BoxGeometry(3, 1.9, 3), weiss, 0, 13, 0);
  netz(g, new T.ConeGeometry(1.05, 6.4, 20), weiss, 0, 17, 0);
  netz(g, new T.SphereGeometry(0.3, 10, 8), mat.gold, 0, 20.3, 0);
  g.scale.setScalar(k);
  g.position.set(x, 0, z);
  ziel.add(g);
}

function leinwand(b, h, male) {
  const c = document.createElement('canvas');
  c.width = b; c.height = h;
  male(c.getContext('2d'));
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
const leuchtbild = map => new T.MeshBasicMaterial({ map, transparent: true, toneMapped: false });

// Bruchsteinmauer in versetzten Reihen
function steintextur(rx, ry) {
  const t = leinwand(512, 512, x => {
    x.fillStyle = '#56555c'; x.fillRect(0, 0, 512, 512);
    let z = 7;
    const zufall = () => (z = (z * 16807) % 2147483647) / 2147483647;
    for (let r = 0; r < 12; r++) {
      const breiten = Array.from({ length: 7 }, () => 0.6 + zufall()), summe = breiten.reduce((a, b) => a + b);
      let px = 0;
      for (const b of breiten) {
        const w = b / summe * 512, ton = 116 + zufall() * 62;
        x.fillStyle = `rgb(${ton},${ton * 0.98},${ton * (0.96 + zufall() * 0.1)})`;
        x.beginPath(); x.roundRect(px + 2.5, r * 42.67 + 2.5, w - 5, 37.5, 7); x.fill();
        x.fillStyle = 'rgba(255,255,255,.12)'; x.fillRect(px + 7, r * 42.67 + 5, w - 14, 4);
        px += w;
      }
    }
  });
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.repeat.set(rx, ry);
  return t;
}
// Schild mit einer Sonne; der Text kommt aus den verschlüsselten Daten
function schildbild(text, gross) {
  return gross ? leinwand(420, 510, x => {
    x.fillStyle = '#e9b65c'; x.fillRect(20, 0, 380, 380);
    x.strokeStyle = '#4a2f1c'; x.fillStyle = '#4a2f1c'; x.lineWidth = 13; x.lineCap = 'round';
    x.beginPath(); x.arc(210, 190, 62, 0, 7); x.fill();
    for (let i = 0; i < 12; i++) { const w = i * Math.PI / 6, l = i % 2 ? 118 : 138; x.beginPath(); x.moveTo(210 + Math.cos(w) * 86, 190 + Math.sin(w) * 86); x.lineTo(210 + Math.cos(w) * l, 190 + Math.sin(w) * l); x.stroke(); }
    x.fillStyle = '#ffe2a0'; x.font = '700 78px Text, sans-serif'; x.textAlign = 'center'; x.letterSpacing = '7px';
    x.fillText(text, 214, 470, 410);
  }) : leinwand(832, 115, x => { x.fillStyle = '#8a4526'; x.font = '700 92px Text, sans-serif'; x.textAlign = 'center'; x.letterSpacing = '26px'; x.fillText(text, 429, 90, 820); });
}
function flagge(land) {
  return leinwand(120, 76, x => {
    const f = (c, ...r) => { x.fillStyle = c; x.fillRect(...r); };
    if (land === 'fr') { f('#21409a', 0, 0, 40, 76); f('#fff', 40, 0, 40, 76); f('#d8232a', 80, 0, 40, 76); }
    if (land === 'de') { f('#1a1a1a', 0, 0, 120, 26); f('#d8232a', 0, 25, 120, 26); f('#f5c400', 0, 51, 120, 25); }
    if (land === 'gb') {
      f('#21307a', 0, 0, 120, 76);
      for (const [c, w] of [['#fff', 16], ['#c8202f', 6]]) { x.strokeStyle = c; x.lineWidth = w; x.beginPath(); x.moveTo(0, 0); x.lineTo(120, 76); x.moveTo(120, 0); x.lineTo(0, 76); x.stroke(); }
      f('#fff', 48, 0, 24, 76); f('#fff', 0, 26, 120, 24); f('#c8202f', 53, 0, 14, 76); f('#c8202f', 0, 31, 120, 14);
    }
    if (land === 'lk') { f('#f2b632', 0, 0, 120, 76); f('#0b6b58', 6, 6, 15, 64); f('#e07a28', 21, 6, 15, 64); f('#8c1d38', 42, 6, 72, 64); x.fillStyle = '#f2b632'; x.beginPath(); x.ellipse(78, 40, 20, 13, 0, 0, 7); x.fill(); x.fillRect(62, 46, 6, 16); x.fillRect(86, 46, 6, 16); x.fillRect(94, 18, 4, 40); }
  });
}

// Hausschild mit Streifen und Wappen, der Name kommt aus den verschlüsselten Daten
function hausschild(text) {
  return leinwand(1024, 268, x => {
    x.fillStyle = '#f4f3ec'; x.fillRect(0, 0, 1024, 268);
    x.fillStyle = '#4fa63a'; x.fillRect(0, 34, 1024, 30);
    x.fillStyle = '#f3b548'; x.fillRect(0, 64, 1024, 26);
    // Wappen: grüner Strauß auf Gold
    x.beginPath(); x.moveTo(52, 26); x.lineTo(228, 26); x.lineTo(228, 150); x.bezierCurveTo(228, 212, 184, 240, 140, 250); x.bezierCurveTo(96, 240, 52, 212, 52, 150); x.closePath();
    x.fillStyle = '#f2b93c'; x.fill(); x.lineWidth = 7; x.strokeStyle = '#2e2a22'; x.stroke();
    x.strokeStyle = '#2f7a36'; x.fillStyle = '#2f7a36'; x.lineCap = 'round'; x.lineWidth = 6;
    for (let i = -3; i < 4; i++) {
      const ex = 140 + i * 21, ey = 66 + Math.abs(i) * 11;
      x.beginPath(); x.moveTo(140 - i * 5, 226); x.quadraticCurveTo(140 + i * 3, 160, ex, ey); x.stroke();
      for (const k of [0, 0.3, 0.6]) for (const s of [-1, 1]) { x.beginPath(); x.ellipse(ex + (140 - ex) * k * 0.7 + s * 9, ey + k * 90, 12, 5.5, s * -0.8, 0, 7); x.fill(); }
    }
    x.fillRect(118, 176, 44, 12);
    x.fillStyle = '#26282c'; x.font = '400 122px Text, sans-serif'; x.textAlign = 'left'; x.fillText(text, 268, 212, 720);
  });
}
function haltestelle(text) {
  return leinwand(256, 384, x => {
    x.fillStyle = '#eeefe9'; x.fillRect(0, 0, 256, 384);
    x.fillStyle = '#1f7d43'; x.beginPath(); x.arc(128, 118, 96, 0, 7); x.fill();
    x.fillStyle = '#f6d13c'; x.beginPath(); x.arc(128, 118, 76, 0, 7); x.fill();
    x.fillStyle = '#1f7d43'; x.font = '700 116px Text, sans-serif'; x.textAlign = 'center'; x.fillText('H', 128, 158);
    x.fillStyle = '#26282c'; x.font = '700 42px Text, sans-serif'; x.fillText(text, 128, 266, 232);
    x.fillStyle = '#e2652f'; x.fillRect(0, 288, 256, 36);
    x.fillStyle = '#9aa0a8'; for (const y of [340, 358]) x.fillRect(24, y, 208, 7);
  });
}

// Graues Eckhaus mit Glasfront unter dem Überhang, blauen Balkonen und Bushaltestelle davor
function wohnanlage({ schild = '', adresse = '' }) {
  const scene = grundszene('winter'), q = new Quader(scene), z = -4, zg = -4.95;
  boden(scene, paletten.winter.boden);
  const putz = m('#bdbab4'), kante = m('#7d8088'), weiss = m('#f1f1ec'), rolladen = m('#d5d4cf'), stahl = m('#3c4753'), blau = m('#4a78b8'), gelb = m('#f0b41f');
  const bunt = [leucht(0xffd27a, 2), leucht(0xff6a55, 1.6), leucht(0x8fd0ff, 1.6)];

  // Haupthaus: Obergeschosse ragen über das verglaste Erdgeschoss
  q.setze(putz, 0.4, 6.55, z - 4.5, 10, 6.9, 9);
  q.setze(putz, 0.4, 1.55, z - 5.05, 9.8, 3.1, 8);
  q.setze(kante, 0.4, 10.1, z - 4.4, 10.5, 0.24, 9.7); q.setze(schnee, 0.4, 10.34, z - 4.4, 10.5, 0.26, 9.7);
  for (const [x, b] of [[-4.35, 0.5], [3.35, 0.42], [5.18, 0.44]]) q.setze(putz, x, 1.55, z - 0.24, b, 3.1, 0.46);
  q.setze(stein, 0.4, 0.07, -3.9, 10, 0.14, 2.3);

  // Glasfront mit dunklen Stahlrahmen, rechts darin die Tür
  const scheibe = (x, b, an) => {
    q.setze(stahl, x, 1.6, zg, b, 2.95, 0.1);
    q.setze(an ? warm : dunkelglas, x, 1.3, zg + 0.06, b - 0.1, 2.05, 0.06);
    q.setze(an ? dunkelglas : warm, x, 2.7, zg + 0.06, b - 0.1, 0.6, 0.06);
  };
  for (let i = 0; i < 6; i++) scheibe(-3.72 + i * 0.77, 0.77, i % 3 !== 1);
  for (const x of [3.95, 4.62]) scheibe(x, 0.67, x < 4);
  const tx = 1.6;
  q.setze(stahl, tx, 1.6, zg + 0.04, 1.9, 2.95, 0.14);
  for (const s of [-1, 1]) { q.setze(warm, tx + s * 0.43, 1.3, zg + 0.12, 0.74, 2.1, 0.06); q.setze(mat.gold, tx + s * 0.1, 1.2, zg + 0.18, 0.05, 0.5, 0.06); }
  q.setze(warm, tx, 2.72, zg + 0.12, 1.6, 0.5, 0.06);
  kranz(scene, tx, 1.8, zg + 0.26, 0.3);
  const licht = new T.PointLight(0xffbf66, 16, 10, 1.6); licht.position.set(tx, 2.75, z + 0.9); scene.add(licht);
  const innen = new T.PointLight(0xffc070, 9, 8, 1.6); innen.position.set(-2.4, 2.4, z + 0.8); scene.add(innen);
  for (const x of [0.3, 2.85]) tanne(scene, x, z + 0.55, 1.4, true);

  // Schild, kleine Adresstafel und Lichterkette an der Kante
  q.setze(kante, -1.55, 4.18, z + 0.05, 5.5, 1.52, 0.12); q.setze(schnee, -1.55, 5, z + 0.12, 5.55, 0.14, 0.26);
  netz(scene, new T.PlaneGeometry(5.36, 1.4), leuchtbild(hausschild(schild)), -1.55, 4.18, z + 0.12).castShadow = false;
  if (adresse) netz(scene, new T.PlaneGeometry(1.3, 0.24), leuchtbild(leinwand(416, 77, x => { x.fillStyle = '#eceae3'; x.fillRect(0, 0, 416, 77); x.fillStyle = '#2b2d33'; x.font = '700 44px Text, sans-serif'; x.textAlign = 'center'; x.fillText(adresse, 208, 53, 392); })), -3.65, 3.27, z + 0.03).castShadow = false;
  lichterkette(scene, Array.from({ length: 11 }, (_, i) => v(-4.6 + i, i % 2 ? 2.86 : 3.08, z + 0.1)), 40, [0xffd27a]);

  // Stern aus Lämpchen auf der leeren Giebelwand
  const lampen = new Quader(scene, new T.SphereGeometry(0.075, 8, 6)), ecke = i => { const w = Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 0.58 : 1.4; return [-1.55 + Math.cos(w) * r, 7.5 + Math.sin(w) * r]; };
  for (let i = 0; i < 10; i++) for (let k = 0; k < 5; k++) { const [ax, ay] = ecke(i), [bx, by] = ecke(i + 1); lampen.setze(bunt[0], mix(ax, bx, k / 5), mix(ay, by, k / 5), z + 0.09, 1, 1, 1); }
  lampen.fertig();

  // Zwei Fensterreihen rechts: schmal mit Brüstung, breit mit Rollladen, jeweils mit Lichterbogen
  const fenster = (x, y, b, h, an, zu) => {
    q.setze(weiss, x, y, z + 0.04, b + 0.16, h + 0.16, 0.12); q.setze(an ? warm : dunkelglas, x, y, z + 0.09, b, h, 0.08);
    if (zu) { q.setze(rolladen, x, y + h / 2 - zu / 2, z + 0.13, b, zu, 0.05); for (let i = 1; i < zu / 0.12; i++) q.setze(kante, x, y + h / 2 - i * 0.12, z + 0.158, b, 0.012, 0.01); }
    q.setze(weiss, x, y - zu / 2, z + 0.14, 0.05, h - zu, 0.03);
    if (an) for (let i = 0; i < 7; i++) q.setze(bunt[0], x - 0.27 + i * 0.09, y - h / 2 + 0.1 + Math.sin((i + 0.5) / 7 * Math.PI) * 0.22, z + 0.18, 0.045, 0.06, 0.045);
  };
  for (const [y, an] of [[5.05, true], [7.95, false]]) {
    fenster(2.5, y, 0.8, 1.2, !an, an ? 0.5 : 0); q.setze(weiss, 2.5, y - 1.07, z + 0.06, 0.92, 0.86, 0.1); q.setze(schnee, 2.5, y - 1.53, z + 0.15, 1.05, 0.09, 0.26);
    q.setze(blau, 2.5, y - 0.45, z + 0.24, 1.25, 0.05, 0.05);
    fenster(4.15, y, 1.1, 1.2, an, 0.42); q.setze(schnee, 4.15, y - 0.7, z + 0.15, 1.3, 0.09, 0.26);
  }

  // Blaue Balkone an der linken Hausseite
  for (let s = 0; s < 3; s++) for (const bz of [-5.6, -9]) {
    const y = 3.3 + s * 2.35, bx = -5.3;
    q.setze(blau, bx, y, bz, 1.4, 0.16, 2.3); q.setze(schnee, bx, y + 0.11, bz, 1.4, 0.07, 2.3);
    q.setze(blau, bx, y + 1, bz + 1.12, 1.4, 0.07, 0.07); q.setze(blau, bx - 0.67, y + 1, bz, 0.07, 0.07, 2.3); q.setze(schnee, bx, y + 1.06, bz + 1.12, 1.4, 0.06, 0.1);
    for (let i = 0; i < 8; i++) q.setze(blau, bx - 0.66 + i * 0.19, y + 0.54, bz + 1.12, 0.035, 0.92, 0.035);
    for (let i = 0; i < 9; i++) q.setze(blau, bx - 0.67, y + 0.54, bz - 1.05 + i * 0.26, 0.035, 0.92, 0.035);
    for (let i = 0; i < 7; i++) q.setze(bunt[(i + s) % 3], bx - 0.6 + i * 0.2, y + 0.92 - (i % 2) * 0.07, bz + 1.19, 0.065, 0.065, 0.065);
  }

  // Niedriger Flügel mit Ziegeldach, etwas zurückgesetzt
  const fx = 13.4, fb = 16, fz = -6, pfannen = m(0xffffff, { map: ziegeltextur() });
  q.setze(putz, fx, 3.3, fz - 3, fb, 6.6, 6);
  q.setze(stahl, fx, 1.2, fz + 0.03, fb, 1.9, 0.1);
  for (let i = 0; i < 12; i++) q.setze(i % 4 === 2 ? warm : dunkelglas, 6.2 + i * 1.3, 1.2, fz + 0.08, 1.16, 1.7, 0.08);
  for (let i = 0; i < 7; i++) for (const [s, y] of [3.35, 5.5].entries()) { const x = 6.5 + i * 2.2; q.setze(weiss, x, y, fz + 0.04, 1.14, 1.5, 0.1); q.setze((i + s) % 3 ? warm : dunkelglas, x, y, fz + 0.08, 1, 1.36, 0.08); q.setze(weiss, x, y, fz + 0.13, 0.05, 1.36, 0.03); q.setze(schnee, x, y - 0.8, fz + 0.14, 1.2, 0.08, 0.24); }
  const dach = (material, dick, tief, s, hoch) => { const n = netz(scene, new T.BoxGeometry(fb + 0.3, dick, tief), material, fx, 7.6 - s * Math.sin(0.5) + hoch * Math.cos(0.5), fz - 1.5 + s * Math.cos(0.5) + hoch * Math.sin(0.5)); n.rotation.x = 0.5; };
  dach(pfannen, 0.22, 4.4, 0, 0); dach(schnee, 0.24, 2.3, -1.05, 0.16); dach(schnee, 0.18, 0.4, 2.02, 0.16);

  // Gelbes Nachbarhaus mit steilem Dach jenseits der Einfahrt
  const n = new T.Group(), qn = new Quader(n), creme = m('#ffd98a'), braun = m('#7a4b3a'), nb = 7.4, nh = 5.8, rise = nb * 0.6, w = Math.atan(1.2), l = nb / 2 / Math.cos(w) + 0.45;
  qn.setze(creme, 0, nh / 2, 0, nb, nh, 9); qn.setze(m('#8c8078'), 0, 0.9, 0.04, nb + 0.06, 1.8, 9.1); qn.setze(braun, 0, 3.75, 4.53, nb, 0.14, 0.08);
  netz(n, new T.ExtrudeGeometry(new T.Shape([new T.Vector2(-nb / 2, 0), new T.Vector2(nb / 2, 0), new T.Vector2(0, rise)]), { depth: 9, bevelEnabled: false }), creme, 0, nh, -4.5);
  for (const s of [-1, 1]) for (const [material, h, d, lang] of [[m('#8d4434'), 0.14, 0.22, l], [schnee, 0.36, 0.2, l * 0.96]]) qn.setze(material, s * nb / 4 + s * h * 0.5, nh + rise / 2 + h, 0.1, lang, d, 9.6, 0, -s * w);
  for (const [x, y, an] of [[-2, 4.8, true], [0.2, 4.8, false], [2.2, 4.8, true], [-2, 2.75, false], [0.2, 2.75, true], [2.2, 2.75, true], [0, 7.4, true]]) { qn.setze(weiss, x, y, 4.54, 1.08, 1.3, 0.08); qn.setze(an ? warm : dunkelglas, x, y, 4.58, 0.92, 1.14, 0.08); qn.setze(weiss, x, y, 4.63, 0.05, 1.14, 0.03); qn.setze(schnee, x, y - 0.68, 4.64, 1.15, 0.09, 0.22); }
  qn.setze(braun, 1.2, nh + rise + 0.1, -1.5, 0.7, 1.8, 0.7); qn.setze(schnee, 1.2, nh + rise + 1.07, -1.5, 0.8, 0.16, 0.8);
  qn.fertig();
  n.position.set(-15, 0, -12.5); n.rotation.y = 0.22; scene.add(n);

  // Gehweg, Straße mit halb zugeschneiter Bus-Markierung
  q.setze(m(0xbccbea), 0, 0.03, -1.1, 60, 0.12, 3.4);
  q.setze(m(0x93a3cb), 0, 0.01, 4, 70, 0.08, 5.6); q.setze(schnee, 0, 0.05, 1, 70, 0.14, 0.42);
  const spur = netz(scene, new T.PlaneGeometry(3.4, 1.38), m(0xffffff, { transparent: true, opacity: 0.75, depthWrite: false, map: leinwand(640, 260, x => { x.fillStyle = '#fff'; x.font = '700 270px Text, sans-serif'; x.textAlign = 'center'; x.letterSpacing = '24px'; x.fillText('BUS', 332, 226, 600); }) }), 2.1, 0.06, 3.7);
  spur.rotation.x = -Math.PI / 2; spur.castShadow = false;

  // Haltestelle mit Fahrplan
  const hx = 4.05, hz = -1;
  netz(scene, new T.CylinderGeometry(0.065, 0.065, 3.5, 10), gelb, hx, 1.8, hz);
  q.setze(weiss, hx + 0.47, 2.92, hz, 0.84, 1.24, 0.05); q.setze(schnee, hx + 0.47, 3.58, hz, 0.88, 0.1, 0.14);
  netz(scene, new T.PlaneGeometry(0.8, 1.2), leuchtbild(haltestelle(schild)), hx + 0.47, 2.92, hz + 0.035).castShadow = false;
  q.setze(weiss, hx, 1.45, hz + 0.08, 0.56, 0.84, 0.05); q.setze(m('#e2652f'), hx, 1.8, hz + 0.11, 0.56, 0.12, 0.02);
  for (let i = 0; i < 5; i++) q.setze(kante, hx, 1.62 - i * 0.12, hz + 0.11, 0.42, 0.03, 0.02);

  // Zwei weiße Briefkästen und Findlinge vor der Glasfront
  for (const x of [-2.5, -1.75]) { q.setze(weiss, x, 0.5, z + 0.75, 0.14, 0.8, 0.12); q.setze(weiss, x, 1.05, z + 0.78, 0.6, 0.55, 0.26); q.setze(kante, x, 1.18, z + 0.92, 0.4, 0.04, 0.01); q.setze(schnee, x, 1.37, z + 0.78, 0.64, 0.1, 0.3); }
  [[-3.6, 0.42], [-3.05, 0.3], [-0.95, 0.36], [-0.45, 0.28]].forEach(([x, r], i) => { netz(scene, new T.DodecahedronGeometry(r), stein, x, r * 0.5, z + 0.75 + (i % 2) * 0.15).scale.y = 0.75; netz(scene, new T.SphereGeometry(r * 0.75, 12, 7), schnee, x, r * 0.98, z + 0.75 + (i % 2) * 0.15).scale.y = 0.3; });

  kahlbaum(q, 8.6, -1.6, 6.4, 5); kahlbaum(q, 15, -1.6, 6.8, 8); kahlbaum(q, -11.6, -4.4, 5.8, 3);
  q.fertig();
  tanne(scene, -8.2, -12, 5.4); tanne(scene, -6.9, -15, 6.4); tanne(scene, -10.2, -16, 5.8);
  auto(scene, -8.7, -5.2, 0xf1f2f5, -0.2); auto(scene, 11.6, -2.6, 0x5f93b8, 0.03);
  laterne(scene, -5.6, -1.9);
  return {
    scene, bewege: schneefall(scene), massstab: 0.82, tropisch: false,
    park: { ort: v(-6.7, 0.05, 2.3), blick: 0.05 }, santa: v(3, 0.09, -1.5), santaBlick: -1.15,
    ziele: [v(0.95, 0.14, -3.35), v(1.65, 0.14, -3.05), v(2.3, 0.14, -3.4), v(1.4, 0.64, -3.25)], quelle: null,
    kamera: { weit: [v(-3, 4.6, 18), v(-3.2, 4.4, -2)], land: [v(-4.3, 3.8, 15), v(-3.8, 3.5, -1)], nah: [v(3.1, 2.7, 7.2), v(1, 2.35, -3)] },
  };
}

function hotelszene({ schild = '' }) {
  const scene = grundszene('tropen'), q = new Quader(scene);
  boden(scene, paletten.tropen.boden);
  // Ein stiller See, dahinter Baumkronen und zwei weiße Stupas
  const wasser = netz(scene, new T.PlaneGeometry(220, 34), m(0x4a8d9c, { roughness: 0.2, metalness: 0.2 }), 0, 0.05, -28);
  wasser.rotation.x = -Math.PI / 2; wasser.castShadow = false;
  const wellen = Array.from({ length: 9 }, (_, i) => {
    const w = netz(scene, new T.PlaneGeometry(5 + (i % 3) * 3, 0.09), new T.MeshBasicMaterial({ color: 0xffe3c0, transparent: true, opacity: 0.5, depthWrite: false }), -26 + i * 5.6, 0.08, -14 - (i * 5) % 17);
    w.rotation.x = -Math.PI / 2; w.castShadow = w.receiveShadow = false;
    return w;
  });
  const ufer = m(0x6f8f52), laub = [m(0x3c7049), m(0x55834d), m(0x2f5f45)], krone = new T.SphereGeometry(1, 14, 10);
  q.setze(ufer, 0, 0.2, -60, 220, 0.5, 32);
  for (let i = 0; i < 34; i++) netz(scene, krone, laub[i % 3], -58 + i * 3.6, 1.6, -46 - (i * 7) % 6).scale.set(3 + i % 2, 2.2 + (i * 5) % 3 * 0.8, 2.4);
  stupa(scene, -27, -50, 1);
  stupa(scene, 24, -58, 0.62);
  const gras = [m(0x7d9a4c), m(0x5f8a48)];
  for (let i = 0; i < 26; i++) { const n = netz(scene, new T.ConeGeometry(0.05, 0.6 + (i % 4) * 0.16, 4), gras[i % 2], -13 + i * 1.02 + Math.sin(i * 3) * 0.4, 0.3, -9.9 - Math.sin(i * 2) * 0.5); n.rotation.z = Math.sin(i * 5) * 0.25; }
  const sonne = new T.Mesh(new T.CircleGeometry(6.2, 48), new T.MeshBasicMaterial({ color: 0xfff0b8, fog: false }));
  sonne.position.set(-62, 14, -88);
  const hof = new T.Sprite(new T.SpriteMaterial({ map: weicherPunkt(), color: 0xffb169, transparent: true, opacity: 0.75, fog: false, depthWrite: false, blending: T.AdditiveBlending }));
  hof.position.set(-62, 14, -89); hof.scale.setScalar(48);
  scene.add(sonne, hof);

  // Hotel: Steinsockel, grauer Putz, weißes Obergeschoss, Turm mit Schild, Vordach mit Flaggen
  const hx = 2.6, grau = m('#7d7f8c'), dunkelgrau = m('#5c5e6b'), putz = m('#f1ece0'), ziegel = m('#4a3230'), rahmen = m('#a8542c'), pflaster = m('#8d8a86');
  const stein3 = (x, y, z, b, h, t) => netz(scene, new T.BoxGeometry(b, h, t), m(0xffffff, { map: steintextur(b / 3.2, h / 3.2) }), x, y, z);
  const fenster = (x, y, z, b, h, an, spros = 2) => {
    q.setze(dunkelgrau, x, y, z + 0.02, b + 0.34, h + 0.34, 0.1);
    q.setze(rahmen, x, y, z + 0.06, b + 0.12, h + 0.12, 0.1);
    q.setze(an ? warm : dunkelglas, x, y, z + 0.1, b, h, 0.08);
    for (let i = 1; i < spros; i++) q.setze(rahmen, x - b / 2 + b * i / spros, y, z + 0.15, 0.06, h, 0.04);
    q.setze(rahmen, x, y + h * 0.18, z + 0.15, b, 0.06, 0.04);
  };
  const walmdach = (x, y, z, b, t, h) => {
    const d = netz(scene, new T.ConeGeometry(Math.SQRT1_2, 1, 4), ziegel, x, y + h / 2, z);
    d.geometry.rotateY(Math.PI / 4);
    d.scale.set(b, h, t);
    q.setze(holz, x, y - 0.05, z, b * 0.99, 0.12, t * 0.99);
  };
  // Pultdach mit Überstand und Holzsparren
  const traufe = (x, y, z, b) => {
    const d = netz(scene, new T.BoxGeometry(b, 0.2, 2.6), ziegel, x, y + 0.35, z - 0.5);
    d.rotation.x = 0.42;
    for (let i = 0; i <= b / 1.1; i++) q.setze(holz, x - b / 2 + 0.2 + i * 1.1, y - 0.28, z + 0.28, 0.1, 0.5, 0.1);
  };

  // Linker Flügel
  stein3(-3.3, 2, -6, 6.4, 4, 4);
  q.setze(grau, -3.3, 4.9, -6, 6.4, 1.8, 4);
  q.setze(dunkelgrau, -3.3, 4.05, -3.97, 6.5, 0.16, 0.16);
  q.setze(dunkelgrau, -3.3, 5.8, -3.97, 6.5, 0.18, 0.18);
  q.setze(putz, -3.3, 6.95, -6, 6.4, 2.2, 4);
  [-5.5, -3.9, -2.3].forEach((x, i) => { fenster(x, 2.7, -4, 0.95, 1.3, i !== 1); fenster(x, 4.95, -4, 0.72, 1.15, i === 1); });
  fenster(-0.95, 2.7, -4, 0.8, 1.3, true);
  fenster(-0.95, 4.95, -4, 0.72, 1.15, true);
  fenster(-5.3, 7, -4, 0.7, 1.15, true); fenster(-3.7, 7, -4, 0.7, 1.15, false);
  q.setze(m('#8c6a4f'), -1.45, 6.95, -3.97, 2, 1.7, 0.06);
  q.setze(holz, -1.45, 6.75, -3.62, 2.1, 0.07, 0.07);
  for (let i = 0; i < 9; i++) q.setze(holz, -2.45 + i * 0.25, 6.4, -3.62, 0.045, 0.7, 0.045);
  q.setze(dunkelgrau, -1.45, 6.03, -3.75, 2.2, 0.1, 0.6);
  traufe(-3.3, 8.05, -3.9, 6.9);

  // Verglaste Mitte
  q.setze(putz, hx, 3.7, -6.4, 5.4, 7.4, 4);
  for (let s = 0; s < 2; s++) for (let i = 0; i < 6; i++) {
    const x = hx - 2.05 + i * 0.82, y = 4.35 + s * 1.95;
    q.setze(rahmen, x, y, -4.38, 0.8, 1.6, 0.08);
    q.setze((i + s * 2) % 4 === 1 ? dunkelglas : warm, x, y, -4.33, 0.7, 1.48, 0.08);
    q.setze(rahmen, x, y + 0.25, -4.28, 0.7, 0.05, 0.04);
  }
  for (const s of [-1, 1]) { q.setze(rahmen, hx + s * 1.6, 1.45, -4.36, 1.25, 2.3, 0.1); q.setze(warm, hx + s * 1.6, 1.45, -4.3, 1.08, 2.1, 0.08); q.setze(rahmen, hx + s * 1.6, 1.45, -4.25, 0.05, 2.1, 0.04); }
  for (const x of [-2.55, -0.02, 2.55]) q.setze(putz, hx + x, 5.35, -4.28, 0.2, 4, 0.26);
  q.setze(dunkelgrau, hx, 5.33, -4.26, 5.3, 0.22, 0.2);
  traufe(hx, 7.35, -4.3, 5.5);

  // Turm
  stein3(6.7, 1.9, -5, 3.1, 3.8, 4);
  q.setze(m('#a5a6af'), 6.7, 7.2, -5, 2.9, 6.8, 3.8);
  q.setze(dunkelgrau, 6.7, 3.85, -2.98, 3.2, 0.16, 0.2);
  q.setze(dunkelgrau, 6.7, 9.75, -3.06, 3.1, 0.16, 0.2);
  walmdach(6.7, 10.75, -5, 4.7, 5.4, 1.7);
  for (const x of [-0.8, 0, 0.8]) q.setze(warm, 6.7 + x, 10.2, -3.06, 0.4, 0.42, 0.08);
  fenster(6.7, 5.1, -3.1, 0.95, 1.1, true); fenster(6.7, 2.2, -3, 0.95, 1.1, true);
  const tafel = netz(scene, new T.PlaneGeometry(2.1, 2.55), leuchtbild(schildbild(schild, true)), 6.7, 7.85, -3.04);
  tafel.castShadow = false;

  // Rechter Flügel
  stein3(11.3, 1.7, -6.4, 6.4, 3.4, 4);
  q.setze(grau, 11.3, 4.4, -6.4, 6.4, 2, 4); q.setze(putz, 11.3, 6, -6.4, 6.4, 1.3, 4);
  for (let i = 0; i < 4; i++) { fenster(9.1 + i * 1.5, 2.1, -4.4, 0.8, 1.2, i % 2 === 0); fenster(9.1 + i * 1.5, 4.6, -4.4, 0.7, 1.1, i % 2 === 1); }
  traufe(11.3, 6.7, -4.3, 6.6);

  // Eingang, Vordach und Flaggen
  tuer(scene, q, hx, 0.1, -4.3, '#8a4526');
  q.setze(pflaster, hx + 0.6, 0.03, 0.4, 8.4, 0.1, 9.6);
  q.setze(putz, hx, 3.12, -2.7, 5.5, 0.42, 3.2);
  q.setze(dunkelgrau, hx, 2.88, -2.7, 5.3, 0.1, 3);
  for (const s of [-1, 1]) { q.setze(grau, hx + s * 2.45, 1.45, -1.45, 0.42, 2.9, 0.42); q.setze(stein, hx + s * 2.45, 0.35, -1.45, 0.58, 0.7, 0.58); }
  const zeile = netz(scene, new T.PlaneGeometry(2.6, 0.36), leuchtbild(schildbild(schild, false)), hx, 3.12, -1.085);
  zeile.castShadow = false;
  const fahnen = ['fr', 'de', 'gb', 'lk'].map((land, i) => {
    const x = hx - 1.95 + i * 1.3;
    netz(scene, new T.CylinderGeometry(0.025, 0.03, 1.5, 6), mat.weiss, x, 4.05, -1.5);
    const f = netz(scene, new T.PlaneGeometry(0.72, 0.46, 10, 1), m(0xffffff, { map: flagge(land), side: T.DoubleSide }), x + 0.38, 4.53, -1.5);
    f.castShadow = false;
    return f;
  });
  q.fertig();

  // Pförtnerhaus unter dem Grün, Eisentor rechts, Strommast an der Straße
  const px = -1.15, pz = -0.15;
  const pf = new Quader(scene), torfarbe = m('#2b2b30');
  pf.setze(m('#9a9aa2'), px, 1.15, pz, 1.7, 2.3, 1.5); pf.setze(dunkelgrau, px, 0.95, pz, 1.8, 0.1, 1.6); pf.setze(dunkelgrau, px, 2.35, pz, 2, 0.14, 1.8);
  pf.setze(rahmen, px, 1.6, pz + 0.76, 1.02, 0.96, 0.06); pf.setze(warm, px, 1.6, pz + 0.79, 0.88, 0.82, 0.05); pf.setze(rahmen, px, 1.6, pz + 0.82, 0.05, 0.82, 0.03);
  for (const x of [7, 10.6]) { pf.setze(putz, x, 0.95, 0.9, 0.42, 1.9, 0.42); pf.setze(dunkelgrau, x, 1.95, 0.9, 0.54, 0.12, 0.54); }
  for (let i = 0; i < 15; i++) pf.setze(torfarbe, 7.35 + i * 0.21, 0.85, 0.9, 0.035, 1.5, 0.035);
  for (const y of [0.2, 1.5]) pf.setze(torfarbe, 8.8, y, 0.9, 3.1, 0.06, 0.05);
  pf.fertig();
  netz(scene, new T.CylinderGeometry(0.1, 0.14, 8.6, 10), m('#a39d92'), -6.4, 4.3, -0.4);
  netz(scene, new T.BoxGeometry(0.1, 0.1, 1.3), m('#8a8378'), -6.4, 8.2, -0.4);
  for (const k of [-0.5, 0.5]) netz(scene, new T.TubeGeometry(new T.CatmullRomCurve3([v(-30, 8.6, k - 0.4), v(-18, 7.7, k - 0.4), v(-6.4, 8.25, k - 0.4), v(9, 8.4, k + 1.6), v(30, 9.4, k + 3)]), 40, 0.018, 4), torfarbe, 0, 0, 0).castShadow = false;
  // Grün am Vordach und Beete davor
  const blatt = [m('#5d9a45'), m('#7fb24f'), m('#3f7d42')], rot = [m('#b4503a'), m('#a8407a'), m('#d9a63f')];
  const gruenes = new Quader(scene, krone), busch = (x, y, z, r, material) => gruenes.setze(material, x, y, z, r, r * 0.85, r);
  for (let i = 0; i < 26; i++) { const w = i * 2.4, rr = 0.2 * Math.sqrt(i); busch(px + Math.cos(w) * rr, 2.75 - rr * 0.28 + (i % 3) * 0.06, pz + Math.sin(w) * rr * 0.9, 0.34, blatt[i % 3]); }
  for (let i = 0; i < 14; i++) for (let k = 0; k < 1 + (i * 5) % 4; k++) busch(px - 0.95 + i * 0.15, 2.3 - k * 0.24, pz + 0.95, 0.15 - k * 0.018, blatt[(i + k) % 3]);
  for (let i = 0; i < 9; i++) for (let k = 0; k < 2 + (i * 5) % 3; k++) busch(hx - 2.75 + (i % 3) * 0.28, 3.3 - k * 0.34, -1.05 - i * 0.18, 0.25 - k * 0.035, blatt[(i + k) % 3]);
  for (let i = 0; i < 15; i++) busch(-6.6 + (i * 0.43), 0.3 + (i * 7) % 4 * 0.13, -2.9 - (i * 5) % 3 * 0.35, 0.5 + (i * 3) % 4 * 0.1, i % 4 === 1 ? rot[i % 3] : blatt[i % 3]);
  for (let i = 0; i < 12; i++) busch(8.4 + i * 0.5, 0.3 + (i * 5) % 3 * 0.12, -3 - (i * 7) % 3 * 0.3, 0.5 + (i * 3) % 3 * 0.12, i % 4 === 2 ? rot[(i + 1) % 3] : blatt[i % 3]);
  gruenes.fertig();
  lichterkette(scene, [v(hx - 2.7, 2.86, -1.03), v(hx - 1.35, 2.6, -1), v(hx, 2.84, -1), v(hx + 1.35, 2.6, -1), v(hx + 2.7, 2.86, -1.03)], 26, [0xffd27a, 0xff7a5c, 0x7fe0d0]);
  const stroh = m('#b98a4a');
  palme(scene, -8.3, -3.6, 7.2, -1.2, 0.3);
  palme(scene, -11.5, -7.5, 8.4, 1.3, 0.8);
  palme(scene, 9.6, -1.6, 6.6, 1.3, -0.3);
  // Kleiner Schneemann aus Sand mit Schirmhut
  const sand = m(0xe5bd80);
  for (const [y, r] of [[0.42, 0.5], [1.05, 0.36], [1.52, 0.25]]) netz(scene, new T.SphereGeometry(r, 18, 12), sand, 6.5, y, 1.3);
  netz(scene, new T.ConeGeometry(0.46, 0.26, 16), stroh, 6.5, 1.82, 1.3);
  netz(scene, new T.TorusGeometry(0.25, 0.07, 8, 18), mat.rot, 6.5, 1.3, 1.3).rotation.x = Math.PI / 2;
  const vz = -1.5;
  return {
    scene, massstab: 0.82, tropisch: true,
    bewege: (dt, t) => {
      wellen.forEach((w, i) => { w.position.x = -26 + i * 5.6 + Math.sin(t * 0.25 + i) * 1.2; w.material.opacity = 0.3 + 0.25 * Math.sin(t * 0.8 + i * 1.7); });
      fahnen.forEach((f, i) => {
        const p = f.geometry.attributes.position;
        for (let k = 0; k < p.count; k++) { const q2 = p.getX(k) / 0.72 + 0.5; p.setZ(k, Math.sin(q2 * 5 - t * 4 + i) * 0.07 * q2); }
        p.needsUpdate = true;
      });
    },
    park: { ort: v(-5.4, 0, 2.4), blick: 0.08 },
    santa: v(hx + 1.35, 0, 0.7), santaBlick: -1.1,
    ziele: [v(hx - 0.75, 0.08, vz), v(hx + 0.05, 0.08, vz + 0.2), v(hx + 0.8, 0.08, vz - 0.05), v(hx - 0.3, 0.58, vz)], quelle: null,
    kamera: { weit: [v(-1, 4.6, 20), v(0.2, 4.6, -4)], land: [v(-0.4, 3.4, 16.5), v(-0.7, 4.1, -2)], nah: [v(hx + 1.7, 2.3, 9), v(hx + 0.35, 2.7, -1.6)] },
  };
}

const bogenflug = (ding, von, nach, hoehe, dauer, warten = 0, dreh = 0) => tween(dauer, p => {
  ding.position.lerpVectors(von, nach, p);
  ding.position.y += Math.sin(Math.PI * p) * hoehe;
  if (dreh) ding.rotation.y = dreh * p;
}, kurven.sanft, warten);

export function baueBuehne(ort, schlitten, kamera) {
  const b = (bauplan[ort.typ] ?? bauplan.haustuer)(ort);
  const { scene, park } = b;
  const { g, santa } = schlitten;
  const blick = { ort: b.kamera.weit[0].clone(), ziel: b.kamera.weit[1].clone() };
  const dinge = [];
  schlitten.sitzen();
  santa.brille.visible = b.tropisch;
  scene.add(g);
  g.scale.setScalar(b.massstab);

  const richteKamera = t => {
    const hochkant = Math.max(0, 1.25 - kamera.aspect), fern = 1 + hochkant * 0.42;
    kamera.fov = mix(38, 52, Math.min(1, hochkant * 1.3));
    kamera.position.copy(blick.ort).sub(blick.ziel).multiplyScalar(fern).add(blick.ziel);
    if (!uhr.ruhig) { kamera.position.x += Math.sin(t * 0.35) * 0.12; kamera.position.y += Math.sin(t * 0.5) * 0.06; }
    kamera.lookAt(blick.ziel);
    kamera.updateProjectionMatrix();
  };
  const fahre = (nach, dauer) => {
    const o = blick.ort.clone(), z = blick.ziel.clone();
    return tween(dauer, p => { blick.ort.lerpVectors(o, nach[0], p); blick.ziel.lerpVectors(z, nach[1], p); }, kurven.weich);
  };

  const landeblick = b.kamera.land ?? [b.kamera.weit[0].clone().lerp(b.kamera.nah[0], 0.3), b.kamera.weit[1].clone().lerp(b.kamera.nah[1], 0.35)];
  let lauf = 1;
  const parken = () => { g.position.copy(park.ort); g.rotation.set(0, park.blick, 0); };
  const folge = async (punkte, dauer, kurve, hin) => {
    const k = new T.CatmullRomCurve3(punkte), r = v(0, 0, 0);
    await tween(dauer, p => {
      k.getPointAt(p, g.position);
      k.getTangentAt(p, r);
      const eben = hin ? kurven.sanft(Math.max(0, (p - 0.72) / 0.28)) : 1 - kurven.sanft(Math.min(1, p / 0.25));
      g.rotation.set(0, mix(Math.atan2(-r.z, r.x), park.blick, eben), mix(Math.atan2(r.y, Math.hypot(r.x, r.z)), 0, eben), 'YXZ');
    }, kurve);
  };
  const welt = lokal => { g.updateMatrixWorld(true); return g.localToWorld(lokal.clone()); };
  const sackOrt = () => welt(v(-0.78, 2.0, 0));

  async function landen() {
    const p = park.ort;
    fahre(landeblick, 4);
    await folge([v(p.x - 17, p.y + 8, p.z - 5), v(p.x - 10, p.y + 5.5, p.z + 0.5), v(p.x - 4.5, p.y + 1.4, p.z + 0.3), p.clone()], 3.8, kurven.aus, true);
    parken();
    lauf = 0;
    klang.landung();
  }
  async function aussteigen() {
    const s = santa.g, von = welt(v(0.2, 0.5, 0));
    scene.add(s);
    s.scale.setScalar(b.massstab * 1.12);
    s.rotation.set(0, park.blick, 0);
    santa.pose(0.5, 0.5, 0.35);
    const nach = b.santa, w0 = park.blick;
    fahre(b.kamera.nah, 2.6);
    // Ein Satz aus dem Schlitten, dann kleine Schritte
    const mitte = von.clone().lerp(nach, 0.42);
    mitte.y = nach.y;
    await bogenflug(s, von, mitte, 1.1, 0.75);
    const weg = Math.atan2(-(nach.z - mitte.z), nach.x - mitte.x);
    await tween(1.25, (p, q) => {
      s.position.lerpVectors(mitte, nach, p);
      s.position.y = nach.y + Math.abs(Math.sin(q * Math.PI * 4)) * 0.16;
      s.rotation.y = mix(w0, weg, Math.min(1, q * 4));
      s.rotation.x = Math.sin(q * Math.PI * 4) * 0.08;
    });
    s.rotation.x = 0;
    await tween(0.4, p => { s.rotation.y = mix(weg, b.santaBlick, p); });
  }
  async function verteilen() {
    santa.pose(1.4, 2.5, 0.3);
    await Promise.all(b.ziele.map(async (ziel, i) => {
      const ge = baueGeschenk((b.schornstein ? 0.62 : [0.74, 0.62, 0.7, 0.5][i]), i);
      dinge.push(ge); ge.visible = false; scene.add(ge);
      await pause(i * 0.5 + 0.01);
      ge.visible = true;
      const von = sackOrt();
      await bogenflug(ge, von, ziel, b.schornstein ? 2.1 : 2.3, 1.05, 0, 6.6 + i * 0.4);
      klang.geschenk(i);
      if (b.schornstein) {
        glitzer(b.schornstein, 16);
        await tween(0.35, p => { ge.position.y = ziel.y - p * 1.3; ge.scale.setScalar(0.62 * (1 - p * 0.45)); }, kurven.ein);
        ge.visible = false;
        ge.sorte = i;
      } else await tween(0.28, p => { const d = Math.sin(p * Math.PI) * 0.16, s = [0.74, 0.62, 0.7, 0.5][i]; ge.scale.set(s * (1 + d), s * (1 - d), s * (1 + d)); });
    }));
    if (b.terrasse) await zurTerrasse(b.terrasse);
  }
  // Durch den Schornstein, durchs Wohnzimmer und auf den gedeckten Tisch
  async function zurTerrasse(te) {
    const s = santa.g, von = s.position.clone(), w = s.rotation.y;
    santa.pose(2.4, 2.4, 0.6);
    const rechts = kamera.aspect < 0.8 ? 0.3 : 0;
    const fahrt = fahre(te.kamera.map(k => k.clone().add(v(rechts, 0, 0))), 2);
    await Promise.all([fahrt, tween(1.7, (p, q) => {
      s.position.lerpVectors(von, te.santa, p);
      s.position.y += Math.sin(Math.PI * p) * 1.3;
      s.rotation.y = mix(w, te.santaBlick, q);
    }, kurven.sanft, 0.15)]);
    santa.pose(0.4, 2.6, 0.35);
    glitzer(te.tuer, 22);
    await Promise.all(dinge.filter(d => d.sorte !== undefined).map(async (d, i) => {
      const gr = [0.46, 0.4, 0.42, 0.48][i];
      await pause(i * 0.4 + 0.01);
      d.scale.setScalar(gr);
      d.visible = true;
      await bogenflug(d, te.tuer, te.ziele[i], 1.25, 0.95, 0, 6.6 + i * 0.3);
      klang.geschenk(i + 1);
      await tween(0.28, p => { const k = Math.sin(p * Math.PI) * 0.16; d.scale.set(gr * (1 + k), gr * (1 - k), gr * (1 + k)); });
    }));
  }
  async function einladen() {
    santa.pose(2.2, 2.2, 0.5);
    const posten = [];
    for (let i = 0; i < 9; i++) {
      const brief = i % 3 === 0;
      const d = brief ? baueUmschlag() : baueGeschenk(0.42 + (i % 3) * 0.08, i);
      if (brief) d.scale.setScalar(0.75);
      d.visible = false; scene.add(d); dinge.push(d);
      posten.push((async () => {
        await pause(i * 0.42 + 0.01);
        d.visible = true;
        await bogenflug(d, b.quelle.clone().add(v((i % 3 - 1) * 0.35, 0, 0)), sackOrt(), 2.5 + (i % 2) * 0.6, 1.25, 0, 7);
        klang.geschenk(i);
        d.visible = false;
        const s = schlitten.sack.scale;
        await tween(0.25, p => s.setScalar(1 + Math.sin(p * Math.PI) * 0.14));
      })());
    }
    await Promise.all(posten);
  }
  async function einsteigen() {
    const s = santa.g, von = s.position.clone(), nach = welt(v(0.2, 0.36, 0)), w = s.rotation.y;
    santa.pose(0.6, 0.6, 0.35);
    fahre(landeblick, b.terrasse ? 1.6 : 1.3);
    await tween(b.terrasse ? 1.6 : 1.3, (p, q) => {
      s.position.lerpVectors(von, nach, p);
      s.position.y += Math.sin(Math.PI * p) * 1.5;
      s.rotation.y = mix(w, park.blick, q);
      s.scale.setScalar(b.massstab * mix(1.12, 1, q));
    });
    schlitten.sitzen();
  }
  async function abheben() {
    lauf = 1;
    const p = park.ort;
    const z = blick.ziel.clone(), o = blick.ort.clone();
    // Die Kamera folgt langsamer als der Schlitten, damit er im Bild immer nach vorne zieht
    const nachher = v(0, 0, 0);
    tween(2.7, (_, q) => { nachher.copy(g.position).sub(p).multiplyScalar(0.45); blick.ziel.copy(z).add(nachher); blick.ort.lerpVectors(o, b.kamera.weit[0], kurven.sanft(q) * 0.4); }, kurven.linear);
    await folge([p.clone(), v(p.x + 4, p.y + 0.9, p.z + 0.3), v(p.x + 10, p.y + 5, p.z - 1), v(p.x + 19, p.y + 12, p.z - 6)], 2.7, kurven.ein, false);
  }
  async function briefFliegt() {
    const u = baueUmschlag();
    dinge.push(u); scene.add(u);
    const von = santa.g.position.clone().add(v(0, 1.4 * b.massstab, 0.3));
    santa.pose(0.4, 2.7, 0.25);
    klang.papier();
    const r = v(0, 0, -1), nach = v(0, 0, 0);
    await tween(1.7, p => {
      r.set(0, 0, -1).applyQuaternion(kamera.quaternion);
      nach.copy(kamera.position).addScaledVector(r, 2.4);
      u.position.lerpVectors(von, nach, p);
      u.position.y += Math.sin(p * Math.PI) * 1.1;
      u.position.x += Math.sin(p * Math.PI * 2) * 0.8;
      u.quaternion.copy(kamera.quaternion);
      u.rotateY((1 - p) * 7); u.rotateZ(Math.sin(p * Math.PI) * 0.5);
      u.scale.setScalar(mix(0.35, 1, p));
    }, kurven.sanft);
    u.visible = false;
  }

  const funken = punktwolke(120, 0.32, 0xffdf8a, true), fp = funken.geometry.attributes.position;
  const teile = Array.from({ length: 120 }, () => ({ l: 0, o: v(0, -99, 0), g: v(0, 0, 0) }));
  let naechster = 0;
  scene.add(funken);
  function glitzer(ort, n) {
    for (let i = 0; i < n; i++) {
      const t = teile[naechster++ % 120], w = Math.random() * 6.28;
      t.l = 1; t.o.copy(ort); t.g.set(Math.cos(w) * 1.1, 2 + Math.random() * 1.6, Math.sin(w) * 1.1);
    }
  }
  function bewege(dt, t) {
    b.bewege(dt, t);
    schlitten.bewege(dt, t, lauf);
    if (lauf && !uhr.ruhig) { const h = welt(v(-1.7, 0.2, Math.random() - 0.5)); const q = teile[naechster++ % 120]; q.l = 1; q.o.copy(h); q.g.set(Math.random() - 0.5, Math.random() * 0.4, Math.random() - 0.5); }
    teile.forEach((q, i) => {
      q.l = Math.max(0, q.l - dt * 0.8);
      q.g.y -= dt * 2.4;
      q.o.addScaledVector(q.g, dt);
      fp.setXYZ(i, q.o.x, q.l ? q.o.y : -99, q.o.z);
    });
    fp.needsUpdate = true;
    if (santa.g.parent === scene && !lauf) santa.kopf.rotation.z = Math.sin(t * 1.8) * 0.04;
    richteKamera(t);
  }
  const winken = () => { let ende = false; const los = async () => { while (!ende && !uhr.ruhig) await tween(0.9, (_, q) => santa.pose(0.4, 2.7 + Math.sin(q * Math.PI * 2) * 0.28, 0.35)); }; los(); return () => { ende = true; }; };
  const startbereit = () => { parken(); lauf = 0; const s = santa.g; scene.add(s); s.position.copy(b.santa); s.rotation.set(0, b.santaBlick, 0); s.scale.setScalar(b.massstab * 1.12); santa.pose(0.4, 2.6, 0.35); };
  const naeher = dauer => fahre(b.kamera.nah, dauer);

  function weg() {
    schlitten.sitzen();
    scene.remove(g);
    g.scale.setScalar(1);
    g.rotation.set(0, 0, 0);
    g.position.set(0, 0, 0);
    const gemeinsam = new Set(Object.values(mat));
    scene.traverse(n => { n.geometry?.dispose(); if (n.isInstancedMesh) n.dispose(); if (n.material && !gemeinsam.has(n.material)) { if (n.material.map !== punktbild) n.material.map?.dispose(); n.material.dispose(); } if (n.isLight) n.dispose?.(); });
  }
  return { scene, bewege, landen, aussteigen, verteilen, einladen, einsteigen, abheben, briefFliegt, winken, startbereit, naeher, weg, tropisch: b.tropisch };
}
