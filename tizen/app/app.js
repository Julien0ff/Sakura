// Old syntax on purpose: this page must run on every Tizen version.
// replace(): « Retour » on the site's home page doesn't come back here.
var msg = document.getElementById('msg');
function start() {
  if (navigator.onLine === false) {
    msg.textContent = 'Pas de connexion Internet. Nouvel essai…';
    setTimeout(start, 3000);
    return;
  }
  msg.textContent = '';
  location.replace('https://sakura.thefoxy.me/');
}
start();
