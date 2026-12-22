// Schlitten, Weihnachtsmann, Rentiere, Geschenke und Umschlag. Vorne ist +X.
import * as T from '../vendor/three.module.js';

const m = (color, o = {}) => new T.MeshStandardMaterial({ color, roughness: 0.72, ...o });
export const mat = {
  rot: m(0xc4202c, { roughness: 0.45 }), dunkelrot: m(0x8c1420), gold: m(0xf2b83e, { metalness: 0.55, roughness: 0.32 }),
  weiss: m(0xfdfaf4, { roughness: 0.95 }), haut: m(0xf0b896), schwarz: m(0x26222b), fell: m(0x8a5a38), fellhell: m(0xc99a6c),
  geweih: m(0xe2c79b), sack: m(0x9a6b3c, { roughness: 1 }), nase: m(0xff3b30, { emissive: 0xff2a1c, emissiveIntensity: 1.6 }),
  brille: m(0x111318, { roughness: 0.15 }), gruen: m(0x1f7a4d), blau: m(0x2f62b8), papier: m(0xfbf1dc, { roughness: 0.9 }),
};

const netz = (geo, material, x = 0, y = 0, z = 0) => {
  const n = new T.Mesh(geo, material);
  n.position.set(x, y, z);
  n.castShadow = true;
  n.receiveShadow = true;
  return n;
};
const kugel = (r, material, x, y, z, sx = 1, sy = 1, sz = 1) => {
  const n = netz(new T.SphereGeometry(r, 20, 14), material, x, y, z);
  n.scale.set(sx, sy, sz);
  return n;
};
const kapsel = (r, l, material, x, y, z) => netz(new T.CapsuleGeometry(r, l, 5, 12), material, x, y, z);
const v = (x, y, z) => new T.Vector3(x, y, z);
const rohr = (punkte, r, material, teile = 28) => netz(new T.TubeGeometry(new T.CatmullRomCurve3(punkte), teile, r, 7), material);

export function baueSanta() {
  const g = new T.Group();
  const beine = new T.Group();
  for (const z of [-0.17, 0.17]) {
    beine.add(kapsel(0.14, 0.26, mat.rot, 0, 0.36, z), kugel(0.17, mat.schwarz, 0.06, 0.13, z, 1.35, 0.8, 0.95));
  }
  g.add(beine);
  g.add(kugel(0.5, mat.rot, 0, 0.88, 0, 0.95, 1.02, 0.98));
  const saum = netz(new T.TorusGeometry(0.4, 0.09, 10, 28), mat.weiss, 0, 0.55, 0);
  saum.rotation.x = Math.PI / 2;
  const guertel = netz(new T.TorusGeometry(0.475, 0.055, 8, 32), mat.schwarz, 0, 0.84, 0);
  guertel.rotation.x = Math.PI / 2;
  g.add(saum, guertel, netz(new T.BoxGeometry(0.05, 0.16, 0.19), mat.gold, 0.51, 0.84, 0), netz(new T.BoxGeometry(0.03, 0.62, 0.11), mat.weiss, 0.44, 1.0, 0));

  const kopf = new T.Group();
  kopf.position.set(0.05, 1.5, 0);
  kopf.add(kugel(0.27, mat.haut, 0, 0, 0), kugel(0.065, mat.haut, 0.28, 0.01, 0));
  // Bart aus vielen Locken
  for (const [x, y, z, r] of [[0.17, -0.17, 0, 0.17], [0.13, -0.14, 0.14, 0.14], [0.13, -0.14, -0.14, 0.14], [0.2, -0.31, 0, 0.14], [0.16, -0.27, 0.1, 0.12], [0.16, -0.27, -0.1, 0.12], [0.03, -0.06, 0.23, 0.1], [0.03, -0.06, -0.23, 0.1], [0.19, -0.42, 0, 0.08]]) kopf.add(kugel(r, mat.weiss, x, y, z));
  for (const s of [-1, 1]) {
    const schnauz = kugel(0.08, mat.weiss, 0.27, -0.07, s * 0.075, 0.7, 0.6, 1.35);
    schnauz.rotation.x = s * 0.35;
    kopf.add(schnauz, kugel(0.03, mat.schwarz, 0.245, 0.07, s * 0.1), kugel(0.045, mat.weiss, 0.24, 0.145, s * 0.1, 0.5, 0.5, 1.3));
  }
  const krempe = netz(new T.TorusGeometry(0.235, 0.075, 10, 26), mat.weiss, -0.02, 0.17, 0);
  krempe.rotation.x = Math.PI / 2;
  krempe.rotation.y = 0.12;
  const muetze = new T.Group();
  muetze.position.set(-0.03, 0.2, 0);
  [[0, 0.06, 0.22], [-0.04, 0.17, 0.18], [-0.11, 0.26, 0.135], [-0.2, 0.31, 0.095], [-0.29, 0.29, 0.065]].forEach(([x, y, r]) => muetze.add(kugel(r, mat.rot, x, y, 0)));
  muetze.add(kugel(0.09, mat.weiss, -0.37, 0.23, 0));
  const brille = new T.Group();
  for (const s of [-1, 1]) brille.add(kugel(0.075, mat.brille, 0.255, 0.07, s * 0.1, 0.35, 0.85, 1.15));
  brille.add(netz(new T.BoxGeometry(0.02, 0.02, 0.4), mat.brille, 0.255, 0.1, 0));
  brille.visible = false;
  kopf.add(krempe, muetze, brille);
  g.add(kopf);

  const arm = s => {
    const a = new T.Group();
    a.position.set(0.04, 1.17, s * 0.37);
    const o = kapsel(0.125, 0.34, mat.rot, 0, -0.2, 0);
    const b = netz(new T.TorusGeometry(0.115, 0.05, 8, 18), mat.weiss, 0, -0.42, 0);
    b.rotation.x = Math.PI / 2;
    a.add(o, b, kugel(0.115, mat.gruen, 0, -0.53, 0));
    g.add(a);
    return a;
  };
  const links = arm(-1), rechts = arm(1);
  const pose = (l, r, spreiz = 0.25) => {
    links.rotation.set(spreiz, 0, l);
    rechts.rotation.set(-spreiz, 0, r);
  };
  pose(1.15, 1.15, 0.05);
  return { g, kopf, links, rechts, pose, brille };
}

function baueRentier(rot) {
  const g = new T.Group();
  const koerper = kapsel(0.27, 0.62, mat.fell, 0, 1.02, 0);
  koerper.rotation.z = Math.PI / 2;
  const hals = kapsel(0.14, 0.42, mat.fell, 0.56, 1.34, 0);
  hals.rotation.z = -0.62;
  const kopf = new T.Group();
  kopf.position.set(0.78, 1.66, 0);
  const schaedel = kapsel(0.135, 0.2, mat.fell, 0.09, -0.03, 0);
  schaedel.rotation.z = Math.PI / 2 - 0.35;
  kopf.add(schaedel, kugel(0.105, mat.fellhell, 0.28, -0.1, 0), kugel(rot ? 0.075 : 0.05, rot ? mat.nase : mat.schwarz, 0.38, -0.07, 0));
  for (const s of [-1, 1]) {
    const ohr = kugel(0.08, mat.fellhell, -0.06, 0.12, s * 0.17, 0.5, 0.6, 1.5);
    kopf.add(ohr, kugel(0.026, mat.schwarz, 0.13, 0.06, s * 0.118));
    kopf.add(rohr([v(-0.02, 0.1, s * 0.06), v(-0.1, 0.32, s * 0.18), v(-0.06, 0.55, s * 0.3), v(0.06, 0.74, s * 0.3)], 0.026, mat.geweih, 14));
    kopf.add(rohr([v(-0.09, 0.3, s * 0.17), v(0.05, 0.42, s * 0.2), v(0.14, 0.52, s * 0.2)], 0.021, mat.geweih, 8));
    kopf.add(rohr([v(-0.07, 0.5, s * 0.28), v(-0.16, 0.62, s * 0.34), v(-0.17, 0.73, s * 0.35)], 0.019, mat.geweih, 8));
  }
  const kragen = netz(new T.TorusGeometry(0.2, 0.05, 8, 24), mat.rot, 0.5, 1.22, 0);
  kragen.rotation.set(0, Math.PI / 2, 0);
  kragen.rotation.x = 0.7;
  g.add(koerper, hals, kopf, kragen, kugel(0.07, mat.gold, 0.68, 1.06, 0), kugel(0.1, mat.weiss, -0.6, 1.14, 0, 1, 1.1, 0.8));
  const gurt = netz(new T.TorusGeometry(0.275, 0.035, 8, 24), mat.rot, -0.05, 1.02, 0);
  gurt.rotation.y = Math.PI / 2;
  g.add(gurt);
  const beine = [];
  for (const [x, z] of [[0.36, 0.15], [0.36, -0.15], [-0.36, 0.15], [-0.36, -0.15]]) {
    const huefte = new T.Group();
    huefte.position.set(x, 0.92, z);
    const knie = new T.Group();
    knie.position.y = -0.42;
    huefte.add(kapsel(0.08, 0.32, mat.fell, 0, -0.2, 0), knie);
    knie.add(kapsel(0.055, 0.32, mat.fellhell, 0, -0.2, 0), netz(new T.CylinderGeometry(0.06, 0.075, 0.1, 10), mat.schwarz, 0, -0.44, 0));
    g.add(huefte);
    beine.push({ huefte, knie });
  }
  return { g, beine, kopf };
}

export function baueSchlitten() {
  const g = new T.Group();
  const wanne = new T.Group();
  const s = new T.Shape();
  s.moveTo(-1.15, 0.42);
  s.lineTo(0.95, 0.42);
  s.bezierCurveTo(1.45, 0.45, 1.6, 0.85, 1.5, 1.2);
  s.bezierCurveTo(1.46, 1.42, 1.18, 1.4, 1.2, 1.18);
  s.bezierCurveTo(1.18, 0.95, 0.9, 0.82, 0.55, 0.84);
  s.bezierCurveTo(-0.05, 0.86, -0.5, 1.0, -0.85, 1.42);
  s.bezierCurveTo(-1.0, 1.66, -1.4, 1.68, -1.42, 1.4);
  s.bezierCurveTo(-1.42, 1.0, -1.4, 0.6, -1.15, 0.42);
  const geo = new T.ExtrudeGeometry(s, { depth: 1.16, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.06, bevelSegments: 3, curveSegments: 14 });
  geo.translate(0, 0, -0.58);
  wanne.add(netz(geo, mat.rot));
  const kante = s.getSpacedPoints(60);
  for (const z of [-0.63, 0.63]) {
    const k = new T.CatmullRomCurve3(kante.map(p => v(p.x, p.y, z)), true);
    wanne.add(netz(new T.TubeGeometry(k, 110, 0.035, 6, true), mat.gold));
    wanne.add(rohr([v(-0.8, 0.72, z * 1.03), v(-0.3, 0.6, z * 1.03), v(0.2, 0.68, z * 1.03), v(0.7, 0.58, z * 1.03), v(1.15, 0.75, z * 1.03)], 0.022, mat.gold));
    const kz = z * 0.86;
    wanne.add(rohr([v(-1.65, 0.1, kz), v(-0.8, 0.06, kz), v(0.6, 0.06, kz), v(1.5, 0.12, kz), v(2.0, 0.42, kz), v(1.98, 0.8, kz), v(1.72, 0.82, kz)], 0.045, mat.gold, 44));
    for (const x of [-0.85, 0.05, 0.85]) wanne.add(rohr([v(x - 0.12, 0.07, kz), v(x, 0.25, kz), v(x, 0.45, kz)], 0.032, mat.gold, 6));
  }
  const sack = new T.Group();
  const kontur = [[0, 0], [0.42, 0.02], [0.56, 0.25], [0.54, 0.55], [0.38, 0.85], [0.2, 0.98], [0.3, 1.12]].map(([x, y]) => new T.Vector2(x, y));
  const beutel = netz(new T.LatheGeometry(new T.SplineCurve(kontur).getPoints(20), 22), mat.sack);
  const schnur = netz(new T.TorusGeometry(0.21, 0.035, 8, 20), mat.gold, 0, 0.97, 0);
  schnur.rotation.x = Math.PI / 2;
  sack.add(beutel, schnur);
  sack.position.set(-0.72, 0.95, 0);
  sack.rotation.z = 0.12;
  const pakete = [baueGeschenk(0.36, 0), baueGeschenk(0.3, 1)];
  pakete[0].position.set(-0.2, 1.02, 0.36);
  pakete[1].position.set(-0.24, 1.06, -0.38);
  pakete[0].rotation.y = 0.5;
  wanne.add(sack, ...pakete);
  g.add(wanne);

  const santa = baueSanta();
  setze(santa);
  wanne.add(santa.g);

  const rentiere = [];
  [[5.35, -0.52], [5.35, 0.52], [3.25, -0.52], [3.25, 0.52]].forEach(([x, z], i) => {
    const r = baueRentier(i === 1);
    r.g.position.set(x, 0, z);
    r.phase = i * 0.9;
    rentiere.push(r);
    g.add(r.g);
  });
  for (const z of [-0.52, 0.52]) {
    g.add(rohr([v(0.62, 1.2, z * 0.6), v(1.8, 1.12, z * 0.75), v(3.7, 1.34, z * 1.28), v(5.8, 1.36, z * 1.28)], 0.018, mat.dunkelrot, 30));
    g.add(rohr([v(1.7, 0.45, z * 0.5), v(3.1, 0.92, 0), v(5.3, 0.98, 0)], 0.026, mat.gold, 20));
  }

  // Galopp in der Luft, ruhiges Stehen am Boden
  let lauf = 0;
  const bewege = (dt, t, ziel) => {
    lauf += (ziel - lauf) * Math.min(1, dt * 4);
    for (const r of rentiere) {
      const p = t * 9 + r.phase;
      r.g.position.y = Math.sin(p) * 0.07 * lauf;
      r.g.rotation.z = Math.sin(p + 0.6) * 0.05 * lauf;
      r.kopf.rotation.z = Math.sin(p) * 0.06 * lauf + Math.sin(t * 1.3 + r.phase) * 0.05 * (1 - lauf);
      r.beine.forEach((b, i) => {
        const q = p + (i < 2 ? 0 : 2.3) + (i % 2) * 0.5;
        b.huefte.rotation.z = Math.sin(q) * 0.7 * lauf;
        b.knie.rotation.z = -(0.55 + Math.cos(q) * 0.55) * lauf;
      });
    }
  };
  return { g, wanne, santa, sack, rentiere, bewege, sitzen: () => { wanne.add(santa.g); setze(santa); } };
}
function setze(santa) {
  santa.g.position.set(0.2, 0.36, 0);
  santa.g.rotation.set(0, 0, 0);
  santa.g.scale.setScalar(1);
  santa.pose(1.15, 1.15, 0.05);
}

const papiere = [[mat.gruen, mat.gold], [mat.rot, mat.weiss], [mat.blau, mat.gold], [mat.weiss, mat.rot]];
export function baueGeschenk(groesse = 0.5, sorte = 0) {
  const [p, b] = papiere[sorte % papiere.length];
  const g = new T.Group();
  const h = [0.8, 1, 0.65, 0.9][sorte % 4];
  g.add(netz(new T.BoxGeometry(1, h, 1), p, 0, h / 2, 0), netz(new T.BoxGeometry(1.03, h * 0.16, 1.03), p, 0, h * 0.93, 0));
  g.add(netz(new T.BoxGeometry(0.17, h * 1.03, 1.05), b, 0, h * 0.515, 0), netz(new T.BoxGeometry(1.05, h * 1.03, 0.17), b, 0, h * 0.515, 0));
  for (const s of [-1, 1]) {
    const schleife = netz(new T.TorusGeometry(0.15, 0.05, 8, 18), b, s * 0.15, h + 0.12, 0);
    schleife.scale.set(1.2, 0.8, 1.4);
    schleife.rotation.z = s * 0.4;
    g.add(schleife);
  }
  g.scale.setScalar(groesse);
  return g;
}

export function baueUmschlag() {
  const g = new T.Group();
  g.add(netz(new T.BoxGeometry(1, 0.68, 0.03), mat.papier));
  const klappe = new T.Shape([new T.Vector2(-0.5, 0.34), new T.Vector2(0.5, 0.34), new T.Vector2(0, -0.06)]);
  const k = netz(new T.ShapeGeometry(klappe), m(0xecdcba, { side: T.DoubleSide }), 0, 0, 0.018);
  const siegel = netz(new T.CylinderGeometry(0.085, 0.085, 0.03, 20), mat.rot, 0, -0.03, 0.025);
  siegel.rotation.x = Math.PI / 2;
  g.add(k, siegel);
  return g;
}
