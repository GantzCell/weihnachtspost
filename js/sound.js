// Spieluhr, Schellen und Wind, alles direkt im Browser erzeugt.
let ctx, summe, windPegel, an = true, melodie = null, uhrwerk = 0;

const HZ = n => 440 * 2 ** ((n - 69) / 12);
// [Tonhöhe, Länge in Schlägen]; beide Lieder sind gemeinfrei
const lieder = {
  flug: { tempo: 0.27, schellen: true, noten: [[76, 1], [76, 1], [76, 2], [76, 1], [76, 1], [76, 2], [76, 1], [79, 1], [72, 1.5], [74, 0.5], [76, 4], [77, 1], [77, 1], [77, 1.5], [77, 0.5], [77, 1], [76, 1], [76, 1], [76, 1], [76, 1], [74, 1], [74, 1], [76, 1], [74, 2], [79, 2], [76, 1], [76, 1], [76, 2], [76, 1], [76, 1], [76, 2], [76, 1], [79, 1], [72, 1.5], [74, 0.5], [76, 4], [77, 1], [77, 1], [77, 1], [77, 1], [77, 1], [76, 1], [76, 1], [76, 1], [79, 1], [79, 1], [77, 1], [74, 1], [72, 4]] },
  brief: { tempo: 0.4, schellen: false, noten: [[67, 1.5], [69, 0.5], [67, 1], [64, 3], [67, 1.5], [69, 0.5], [67, 1], [64, 3], [74, 2], [74, 1], [71, 3], [72, 2], [72, 1], [67, 3], [69, 2], [69, 1], [72, 1.5], [71, 0.5], [69, 1], [67, 1.5], [69, 0.5], [67, 1], [64, 3], [69, 2], [69, 1], [72, 1.5], [71, 0.5], [69, 1], [67, 1.5], [69, 0.5], [67, 1], [64, 3], [74, 2], [74, 1], [77, 1.5], [74, 0.5], [71, 1], [72, 3], [76, 3], [72, 1.5], [67, 0.5], [64, 1], [67, 1.5], [65, 0.5], [62, 1], [60, 5]] },
};

export function tonStarten() {
  if (ctx) return ctx.resume();
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  summe = ctx.createGain();
  summe.gain.value = an ? 0.55 : 0;
  summe.connect(ctx.destination);
  const puffer = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate), d = puffer.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const quelle = ctx.createBufferSource();
  quelle.buffer = puffer;
  quelle.loop = true;
  const f = ctx.createBiquadFilter();
  f.type = 'bandpass'; f.frequency.value = 420; f.Q.value = 0.6;
  windPegel = ctx.createGain();
  windPegel.gain.value = 0;
  quelle.connect(f).connect(windPegel).connect(summe);
  quelle.start();
}

function ton(hz, wann, laenge, laut, art = 'sine') {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = art; o.frequency.value = hz;
  g.gain.setValueAtTime(0.0001, wann);
  g.gain.exponentialRampToValueAtTime(laut, wann + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, wann + laenge);
  o.connect(g).connect(summe);
  o.start(wann); o.stop(wann + laenge + 0.05);
}
const spieluhr = (n, wann, laut = 0.16) => { ton(HZ(n + 12), wann, 1.5, laut); ton(HZ(n + 12) * 3.01, wann, 0.5, laut * 0.22); ton(HZ(n), wann, 1.1, laut * 0.35, 'triangle'); };
const schelle = (wann, laut = 0.035) => { for (const h of [4180, 5230, 6420, 7310]) ton(h * (0.99 + Math.random() * 0.02), wann, 0.13, laut); };

export function musik(name) {
  if (!ctx) return;
  clearInterval(uhrwerk);
  melodie = name && lieder[name];
  if (!melodie) return;
  let i = 0, wann = ctx.currentTime + 0.3, schlag = wann;
  uhrwerk = setInterval(() => {
    if (ctx.state !== 'running') return;
    if (wann < ctx.currentTime - 1) { wann = schlag = ctx.currentTime + 0.1; }
    while (wann < ctx.currentTime + 0.5) {
      const [n, l] = melodie.noten[i];
      spieluhr(n, wann);
      wann += l * melodie.tempo;
      if (++i === melodie.noten.length) { i = 0; wann += melodie.tempo * 4; }
    }
    if (melodie.schellen) while (schlag < ctx.currentTime + 0.5) { schelle(schlag); schlag += melodie.tempo; }
  }, 120);
}
export const wind = (staerke, dauer = 1.5) => windPegel?.gain.setTargetAtTime(staerke * 0.35, ctx.currentTime, dauer / 3);
export const klang = {
  geschenk: i => ctx && [72, 76, 79, 84, 88][i % 5] && spieluhr([72, 76, 79, 84, 88][i % 5], ctx.currentTime, 0.22),
  landung: () => { if (ctx) { for (let i = 0; i < 6; i++) schelle(ctx.currentTime + i * 0.11, 0.06); ton(90, ctx.currentTime, 0.35, 0.4); } },
  papier: () => { if (ctx) for (let i = 0; i < 4; i++) spieluhr(79 + i * 2.5, ctx.currentTime + i * 0.07, 0.09); },
};
export function tonUmschalten() {
  an = !an;
  summe?.gain.setTargetAtTime(an ? 0.55 : 0, ctx.currentTime, 0.08);
  return an;
}
document.addEventListener('visibilitychange', () => { if (ctx) document.hidden ? ctx.suspend() : ctx.resume(); });
