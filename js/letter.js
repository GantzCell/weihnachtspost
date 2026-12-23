// Der Brief: Umschlag antippen, Klappe geht auf, das Blatt kommt heraus.
const $ = s => document.querySelector(s);
const tick = ms => new Promise(r => setTimeout(r, ms));
const klick = el => new Promise(r => el.addEventListener('click', r, { once: true }));

const amEnde = () => { const b = $('#blatt'); $('#mehr').classList.toggle('da', b.scrollHeight - b.scrollTop - b.clientHeight > 12); };
$('#blatt').addEventListener('scroll', amEnde, { passive: true });
addEventListener('resize', amEnde);
$('#mehr').addEventListener('click', () => $('#blatt').scrollTo({ top: $('#blatt').scrollHeight, behavior: 'smooth' }));

export async function zeigeBrief(station, letzter, ruhig, papierklang) {
  const { brief } = station, dlg = $('#post'), umschlag = $('#umschlag'), blatt = $('#blatt');
  $('#adressat').textContent = station.name;
  $('#umschlag').setAttribute('aria-label', `Brief an ${station.name} öffnen`);
  $('#anrede').textContent = brief.anrede;
  $('#text').replaceChildren(...brief.text.map(t => Object.assign(document.createElement('p'), { textContent: t })));
  $('#gruss').textContent = brief.gruss;
  $('#von').textContent = brief.von;
  $('#weiter').textContent = letzter ? 'Zum Schluss' : 'Weiter fliegen';
  blatt.scrollTop = 0;
  dlg.className = 'da';
  dlg.hidden = false;
  umschlag.disabled = false;
  umschlag.focus({ preventScroll: true });
  await klick(umschlag);
  umschlag.disabled = true;
  papierklang();
  dlg.classList.add('offen');
  await tick(ruhig ? 50 : 620);
  dlg.classList.add('lesen');
  amEnde();
  await tick(ruhig ? 50 : 500);
  $('#weiter').focus({ preventScroll: true });
  await klick($('#weiter'));
  dlg.classList.add('fort');
  await tick(ruhig ? 50 : 380);
  dlg.hidden = true;
  dlg.className = '';
}
