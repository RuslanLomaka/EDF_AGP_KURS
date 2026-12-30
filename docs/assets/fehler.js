// "Fehler melden": puts the page the visitor comes from into the prepared e-mail. The visitor sees the text and sends it, or not.
(function () {
  'use strict';
  const mail = document.getElementById('fehler-mail'), zeile = document.getElementById('fehler-seite');
  let seite = '';
  try { const u = new URL(document.referrer); if (u.origin === location.origin && u.pathname !== location.pathname) seite = u.origin + u.pathname; } catch (e) { /* opened directly */ }
  if (seite) { zeile.textContent = 'Seite: ' + seite; zeile.hidden = false; }
  const text = ['Seite: ' + (seite || '(bitte hier die Adresse schreiben)'), '', 'Was ist falsch oder kaputt?', '', '', 'Was haben Sie vorher gemacht?', '', '',
    'Gerät (zum Beispiel Handy, Samsung, Chrome):', ''].join('\r\n');
  mail.href += '&body=' + encodeURIComponent(text);
})();
