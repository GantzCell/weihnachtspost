// Eine gemeinsame Uhr für alles, was sich bewegt.
export const uhr = { t: 0, tempo: 1, ruhig: matchMedia('(prefers-reduced-motion: reduce)').matches };

const tweens = new Set();
const jedesBild = new Set();
let letzte = 0;

export const beiJedemBild = f => (jedesBild.add(f), () => jedesBild.delete(f));

function bild(jetzt) {
  const echt = Math.min(0.05, (jetzt - letzte) / 1000 || 0);
  letzte = jetzt;
  const dt = echt * uhr.tempo;
  uhr.t += dt;
  for (const w of [...tweens]) {
    w.zeit += dt;
    const p = Math.min(1, Math.max(0, w.zeit / w.dauer));
    if (w.zeit >= 0) w.f(w.kurve(p), p);
    if (p >= 1) { tweens.delete(w); w.fertig(); }
  }
  for (const f of jedesBild) f(dt, uhr.t);
  requestAnimationFrame(bild);
}
requestAnimationFrame(bild);

export const kurven = {
  linear: p => p,
  sanft: p => p * p * (3 - 2 * p),
  weich: p => p * p * p * (p * (p * 6 - 15) + 10),
  aus: p => 1 - (1 - p) ** 3,
  ein: p => p ** 3,
};

// Läuft über `dauer` Sekunden und ruft f(0..1) auf. Bei reduzierter Bewegung springt es direkt ans Ende.
export function tween(dauer, f, kurve = kurven.sanft, warten = 0) {
  if (uhr.ruhig) { f(1, 1); return Promise.resolve(); }
  return new Promise(fertig => tweens.add({ dauer, f, kurve, fertig, zeit: -warten }));
}
export const pause = s => tween(s, () => {});

export const mix = (a, b, p) => a + (b - a) * p;
export const klemm = (x, a, b) => Math.min(b, Math.max(a, x));
