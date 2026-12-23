// Ablauf der Reise: Start, Einladen, Flug, Ankunft, Brief, nächste Station.
import { uhr, beiJedemBild, tween, pause, kurven, mix } from './engine.js?v=754d3de1db';
import { tonStarten, musik, wind, klang, tonUmschalten } from './sound.js?v=754d3de1db';
import { zeigeBrief } from './letter.js?v=754d3de1db';

const $ = s => document.querySelector(s);
const klick = el => new Promise(r => el.addEventListener('click', r, { once: true }));
const echtPause = ms => new Promise(r => setTimeout(r, ms));

async function ladeDaten() {
  const schluessel = location.hash.slice(1);
  if (!/^[\w-]{43}$/.test(schluessel)) return null;
  try {
    const roh = Uint8Array.from(atob(schluessel.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
    const antwort = await fetch('stationen.enc?v=754d3de1db');
    if (!antwort.ok) return null;
    const paket = new Uint8Array(await antwort.arrayBuffer());
    const key = await crypto.subtle.importKey('raw', roh, 'AES-GCM', false, ['decrypt']);
    const klar = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: paket.slice(0, 12) }, key, paket.slice(12));
    return JSON.parse(new TextDecoder().decode(klar));
  } catch { return null; }
}

let kurs = 0, flocken;
let T, bild, kamera, schlitten, luft, spur, verdeck, buehne = null, modus = 'kugel', karte = null, kartenmodul, buehnenbau, hoch = 0, kugelRadius = 200, kugelMitte = 0.625;

async function ladeBild() {
  T = await import('../vendor/three.module.js');
  bild = new T.WebGLRenderer({ canvas: $('#buehne'), alpha: true, antialias: true, powerPreference: 'high-performance' });
  bild.setClearColor(0, 0);
  bild.toneMapping = T.ACESFilmicToneMapping;
  bild.toneMappingExposure = 1.12;
  bild.shadowMap.enabled = true;
  bild.shadowMap.type = T.PCFShadowMap;
  kamera = new T.PerspectiveCamera(38, 1, 0.1, 260);
  const sl = await import('./sleigh.js?v=754d3de1db');
  buehnenbau = await import('./scenes.js?v=754d3de1db');
  schlitten = sl.baueSchlitten();
  luft = new T.Scene();
  luft.add(new T.HemisphereLight(0xc3d2ff, 0x4a4f78, 1.9));
  const mond = new T.DirectionalLight(0xfff0d6, 2.6);
  mond.position.set(-6, 9, 7);
  luft.add(mond);
  verdeck = new T.Mesh(new T.SphereGeometry(1, 40, 28), new T.MeshBasicMaterial({ colorWrite: false }));
  verdeck.renderOrder = -1;
  spur = buehnenbau.punktwolke(260, 0.34, 0xffdc8c, true);
  spur.teile = Array.from({ length: 260 }, () => ({ l: 0, o: new T.Vector3(0, -99, 0), g: new T.Vector3() }));
  spur.n = 0;
  luft.add(verdeck, spur);
  // Schneeflocken, die beim Fliegen von vorne nach hinten vorbeiziehen
  flocken = buehnenbau.punktwolke(150, 0.13, 0xffffff);
  const f = flocken.geometry.attributes.position;
  for (let i = 0; i < f.count; i++) f.setXYZ(i, Math.random() * 20 - 10, Math.random() * 9 - 3.5, Math.random() * 20 - 12);
  luft.add(flocken);
}

// Ruckelt ein Gerät, wird die Auflösung schrittweise gesenkt
const stufen = [2, 1.3, 1, 0.75], takt = { stufe: 0, n: 0, summe: 0, zuletzt: 0 };
function messe() {
  const jetzt = performance.now(), d = jetzt - takt.zuletzt;
  takt.zuletzt = jetzt;
  if (d > 400 || document.hidden) return;
  takt.summe += d;
  if (++takt.n < 40) return;
  if (takt.summe / takt.n > 30 && takt.stufe < stufen.length - 1) {
    takt.stufe++;
    groesse();
    karte?.map.setPixelRatio(Math.min(devicePixelRatio, stufen[takt.stufe]));
  }
  takt.n = takt.summe = 0;
}

function groesse() {
  const w = innerWidth, h = innerHeight;
  if (bild) {
    bild.setPixelRatio(Math.min(devicePixelRatio, w < 700 ? 1.75 : 2, stufen[takt.stufe]));
    bild.setSize(w, h, false);
    kamera.aspect = w / h;
    kamera.updateProjectionMatrix();
  }
  if (modus === 'kugel') stelleKugel();
}

function stelleKugel(mitte) {
  const w = innerWidth, h = innerHeight, d = 1.5 * h;
  kugelRadius = Math.min(w * 0.4, h * 0.315);
  kugelMitte = 0.625;
  if (!karte) return;
  const c = karte.map.getCenter(), ziel = mitte ?? [c.lng, 30];
  const s = kugelRadius / Math.hypot(kugelRadius, d), r = d * s / (1 - s);
  karte.weltkugel(ziel, Math.log2(2 * Math.PI * r * Math.cos(ziel[1] * Math.PI / 180) / 512), (kugelMitte - 0.5) * 2 * h);
}

const helfer = {};
function funkeln(dt, von, ruecken, menge) {
  const a = spur.geometry.attributes.position;
  for (let i = 0; i < menge; i++) {
    const q = spur.teile[spur.n++ % 260];
    q.l = 1;
    q.o.copy(von).add(helfer.z.set(Math.random() - 0.5, Math.random() * 0.4 - 0.2, Math.random() - 0.5).multiplyScalar(helfer.s));
    q.g.copy(ruecken).multiplyScalar(0.7 + Math.random() * 0.6).add(helfer.z.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(0.5 * helfer.s));
  }
  spur.teile.forEach((q, i) => { q.l = Math.max(0, q.l - dt * 0.75); q.o.addScaledVector(q.g, dt); a.setXYZ(i, q.o.x, q.l ? q.o.y : -99, q.o.z); });
  a.needsUpdate = true;
}

function zeichne(dt, t) {
  messe();
  if (modus === 'kugel') karte?.drehe(dt);
  if (!bild) return;
  helfer.z ??= new T.Vector3(); helfer.v ??= new T.Vector3(); helfer.r ??= new T.Vector3();
  const { g } = schlitten;
  if (modus === 'buehne' && buehne) {
    buehne.bewege(dt, t);
    bild.render(buehne.scene, kamera);
    return;
  }
  if (g.parent !== luft) { luft.add(g); schlitten.sitzen(); }
  schlitten.bewege(dt, t, 1);
  flocken.visible = modus === 'flug' && !uhr.ruhig;
  if (modus === 'kugel') {
    // Der Schlitten kreist um die Kugel und verschwindet kurz dahinter
    const D = 12, tan = Math.tan(19 * Math.PI / 180), je = D * tan / (innerHeight / 2);
    kamera.fov = 38; kamera.position.set(0, 0, D); kamera.lookAt(0, 0, 0); kamera.updateProjectionMatrix();
    const R = kugelRadius * je, y0 = -(kugelMitte - 0.5) * innerHeight * je;
    verdeck.visible = true; verdeck.position.set(0, y0, 0); verdeck.scale.setScalar(D * Math.sin(Math.atan(R / D)));
    const w = uhr.ruhig ? 1.1 : t * 0.42, b = Math.min(R * 1.2, D * tan * kamera.aspect * 0.8), kipp = 0.34;
    const ort = (q, z) => z.set(Math.cos(q) * b, y0 + Math.sin(q) * b * kipp * -1 + Math.cos(q) * R * 0.22, Math.sin(q) * b);
    ort(w, g.position);
    ort(w - 0.03, helfer.v).sub(g.position).normalize();
    g.rotation.set(0, Math.atan2(-helfer.v.z, helfer.v.x), Math.atan2(helfer.v.y, Math.hypot(helfer.v.x, helfer.v.z)), 'YXZ');
    // Fahrtrichtung: gegen den Uhrzeiger, also mit fallendem Winkel
    g.position.copy(ort(-w, helfer.r));
    ort(-w - 0.03, helfer.v).sub(g.position).normalize();
    g.rotation.set(0, Math.atan2(-helfer.v.z, helfer.v.x), Math.atan2(helfer.v.y, Math.hypot(helfer.v.x, helfer.v.z)), 'YXZ');
    const s = R * 0.085;
    g.scale.setScalar(s);
    helfer.s = s * 1.2;
    helfer.r.copy(g.position).addScaledVector(helfer.v, -1.7 * s);
    spur.material.size = 0.13;
    funkeln(dt, helfer.r, helfer.v.multiplyScalar(-0.25), uhr.ruhig ? 0 : 1);
  } else {
    verdeck.visible = false;
    const hk = Math.max(0, 1.2 - kamera.aspect);
    kamera.fov = mix(38, 52, Math.min(1, hk * 1.4));
    // Je höher der Flug, desto mehr schaut man von oben auf den Schlitten, passend zur Karte
    const flach = kurven.sanft(hoch);
    kamera.position.set(0, mix(11.5 + hk * 4, 4.3 + hk, flach), mix(6 + hk * 2, 10.5 + hk * 4, flach)); kamera.lookAt(0, mix(0, 0.9 + hk * 0.8, flach), mix(0, -2, flach)); kamera.updateProjectionMatrix();
    const s = mix(0.42, 0.85, hoch);
    g.scale.setScalar(s);
    // Die Nase zeigt genau in die Richtung, in die die Karte vorbeizieht
    const gier = Math.PI / 2 - kurs - 0.26 * flach + Math.sin(t * 0.45) * 0.06, vx = Math.cos(gier), vz = -Math.sin(gier);
    g.position.set(Math.sin(t * 0.6) * 0.3 - vx * 1.9 * s, Math.sin(t * 1.1) * 0.22, 0.5 - vz * 1.9 * s);
    g.rotation.set(0, gier, 0.07 + Math.sin(t * 1.1 + 1) * 0.05, 'YXZ');
    const f = flocken.geometry.attributes.position, fx = Math.cos(Math.PI / 2 - kurs), fz = -Math.sin(Math.PI / 2 - kurs), um = (x, a, b) => a + ((x - a) % (b - a) + (b - a)) % (b - a);
    for (let i = 0; i < f.count; i++) f.setXYZ(i, um(f.getX(i) - fx * dt * 11, -10, 10), um(f.getY(i) - dt * 0.8, -3.5, 5.5), um(f.getZ(i) - fz * dt * 11, -12, 8));
    f.needsUpdate = true;
    g.rotateX(Math.sin(t * 0.6 + 1.2) * 0.1);
    g.updateMatrixWorld(true);
    helfer.s = s;
    g.localToWorld(helfer.r.set(-1.8, 0.3, 0));
    g.localToWorld(helfer.v.set(-5.2, -0.6, 0)).sub(helfer.r).multiplyScalar(1.5);
    spur.material.size = 0.34 * s;
    funkeln(dt, helfer.r, helfer.v, 4);
  }
  bild.render(luft, kamera);
}

// Wolken verdecken jeden Szenenwechsel
async function durchWolken(wechsel, warm = false) {
  const w = $('#wolken');
  w.classList.toggle('warm', warm);
  w.classList.add('zu');
  await echtPause(620);
  await wechsel();
  await echtPause(160);
  w.classList.remove('zu');
}
function ansage(zeile, zusatz = '') {
  $('#ansage').classList.toggle('da', !!zeile);
  if (zeile) { $('#zeile').textContent = zeile; $('#zusatz').textContent = zusatz; }
}
const leereBuehne = new Proxy({}, { get: () => async () => {} });
function betrete(ort) {
  modus = 'buehne';
  document.body.dataset.modus = 'buehne';
  $('#karte').style.visibility = 'hidden';
  buehne?.weg();
  try {
    buehne = bild ? buehnenbau.baueBuehne(ort, schlitten, kamera) : null;
  } catch (e) {
    // Eine kaputte Szene darf die Reise nicht anhalten, der Brief kommt trotzdem
    console.debug('Szene:', e.message);
    buehne = null;
  }
  if (buehne) bild.compile(buehne.scene, kamera);
  else document.body.dataset.ort = ort.typ;
  return buehne ?? leereBuehne;
}
function verlasse(neu) {
  buehne?.weg();
  buehne = null;
  modus = neu;
  document.body.dataset.modus = neu;
  $('#karte').style.visibility = '';
}
function schnell(an) {
  uhr.tempo = 1;
  $('#schneller').hidden = !an || uhr.ruhig;
}
const kilometer = m => m > 950 ? `noch ${Math.round(m / 1000).toLocaleString('de-DE')} km` : 'gleich da';

async function fliege(a, b) {
  const heiss = b.typ === 'tropen';
  musik('flug'); wind(0.7);
  hoch = 1; kurs = 0;
  ansage(`Nächster Halt: ${b.name}`, b.ort);
  schnell(true);
  if (!karte || uhr.ruhig) {
    if (karte) { if (heiss) karte.thema('tropen'); await karte.flug(a, b); }
    await echtPause(1900);
    return;
  }
  let gewechselt = false;
  // Kurz vor dem Ziel ziehen schon die Wolken zu, die Karte läuft darunter weiter
  await karte.flug(a, b, s => {
    hoch = s.hoch; kurs = s.kurs;
    $('#zusatz').textContent = `${b.ort}, ${kilometer(s.rest)}`;
    if (heiss && !gewechselt && s.u > 0.45) { gewechselt = true; karte.thema('tropen'); }
  });
}

async function reise(d) {
  const orte = [d.start, ...d.stationen];
  const alle = d.stationen.map((s, i) => [orte[i], s]);
  karte?.thema('winter');
  karte?.route(alle);
  karte?.punkte(orte, 0);
  karte?.vorladen(d.start);
  karte?.vorladen(d.stationen[0]);

  await klick($('#los'));
  tonStarten();
  $('#anfang').classList.remove('da');
  let b;
  await durchWolken(() => { karte?.halt(); b = betrete(d.start); b.startbereit(); });
  $('#anfang').hidden = true;
  musik('flug'); wind(0.15);
  const genug = b.winken();
  ansage(d.start.text);
  schnell(true);
  b.naeher(3);
  await pause(1.6);
  if (typeof genug === 'function') genug();
  await b.einladen();
  schnell(false);
  $('#abheben').hidden = false;
  $('#abheben').focus({ preventScroll: true });
  await klick($('#abheben'));
  $('#abheben').hidden = true;
  ansage('');

  for (let i = 0; i < d.stationen.length; i++) {
    const s = d.stationen[i], warm = s.typ === 'tropen';
    schnell(true);
    await b.einsteigen();
    const weg = b.abheben();
    await pause(1.5);
    await Promise.all([weg, durchWolken(async () => { await weg; verlasse('flug'); karte?.flug && await vorFlug(orte[i], s); }, orte[i].typ === 'tropen')]);
    await fliege(orte[i], s);
    await durchWolken(() => { ansage(''); b = betrete(s); }, warm);
    wind(0.12);
    ansage(s.name, s.ort);
    await b.landen();
    await b.aussteigen();
    await b.verteilen();
    karte?.punkte(orte, i + 1);
    if (d.stationen[i + 1]) karte?.vorladen(d.stationen[i + 1], s);
    await pause(0.5);
    schnell(false);
    ansage('');
    musik('brief');
    await b.briefFliegt();
    await zeigeBrief(s, i === d.stationen.length - 1, uhr.ruhig, klang.papier);
  }

  schnell(true);
  await b.einsteigen();
  const weg = b.abheben();
  await pause(1.5);
  await Promise.all([weg, durchWolken(async () => {
    await weg;
    verlasse('kugel');
    karte?.thema('winter');
    stelleKugel([48, 30]);
  }, true)]);
  schnell(false);
  wind(0);
  $('#ende').hidden = false;
  await echtPause(60);
  $('#ende').classList.add('da');
  $('#nochmal').focus({ preventScroll: true });
  await klick($('#nochmal'));
  $('#ende').classList.remove('da');
  musik(null);
  await echtPause(450);
  $('#ende').hidden = true;
  $('#anfang').hidden = false;
  await echtPause(60);
  $('#anfang').classList.add('da');
}
// Karte schon hinter den Wolken an den Startpunkt setzen
async function vorFlug(a) {
  karte.map.jumpTo({ center: [a.lon, a.lat], zoom: 16.1, pitch: 66, padding: { top: 0, bottom: 0, left: 0, right: 0 } });
}

function merke() {
  try { const schon = sessionStorage.getItem('neu'); sessionStorage.setItem('neu', '1'); return schon; } catch { return true; }
}

async function start() {
  const d = await ladeDaten();
  if (!d) { document.body.dataset.modus = 'zu'; $('#gesperrt').hidden = false; return; }
  $('#anfang h1').textContent = d.titel;
  $('#untertitel').textContent = d.untertitel;
  $('#ende h2').textContent = d.ende.titel;
  $('#schlusstext').textContent = d.ende.text;
  document.body.dataset.modus = 'kugel';
  $('#anfang').hidden = false;
  requestAnimationFrame(() => $('#anfang').classList.add('da'));
  try { await ladeBild(); } catch (e) {
    // Abgebrochener Download: einmal neu laden, erst danach ohne 3D weitermachen
    if (/import|fetch|module/i.test(e.message) && !merke()) { location.reload(); return; }
    console.debug('Ohne 3D:', e.message);
    bild = null;
  }
  if (bild) {
    try {
      kartenmodul = await import('./map.js?v=754d3de1db');
      karte = kartenmodul.baueKarte('karte');
    } catch (e) { console.debug('Ohne Karte:', e.message); karte = null; }
  } else document.body.classList.add('flach');
  addEventListener('resize', groesse);
  groesse();
  stelleKugel([14, 30]);
  beiJedemBild(zeichne);
  $('#schneller').addEventListener('click', () => { uhr.tempo = 5; $('#schneller').hidden = true; });
  $('#ton').hidden = false;
  $('#ton').addEventListener('click', () => {
    const an = tonUmschalten();
    $('#ton').setAttribute('aria-pressed', String(an));
    $('#ton').setAttribute('aria-label', an ? 'Ton ausschalten' : 'Ton einschalten');
  });
  $('#los').disabled = false;
  for (;;) await reise(d);
}
addEventListener('hashchange', () => location.reload());
start();
