import { renderToday } from './today.js';
import { renderPlan } from './plan.js';
import { today } from './format.js';

const SCREENS = { today: renderToday, plan: renderPlan };
const main = document.querySelector('main');
const status = document.getElementById('status');
const announce = (text) => { status.textContent = text; };
let shownOn;

function show() {
  const name = SCREENS[location.hash.slice(1)] ? location.hash.slice(1) : 'today';
  for (const link of document.querySelectorAll('.tabbar a')) {
    link.toggleAttribute('aria-current', false);
    if (link.hash === `#${name}`) link.setAttribute('aria-current', 'page');
  }
  shownOn = today();
  announce('');
  SCREENS[name](main, announce);
  scrollTo(0, 0);
}

addEventListener('hashchange', show);
// Left open overnight: start the new day when the app comes back.
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && shownOn !== today()) show();
});

show();
navigator.storage?.persist?.();
navigator.serviceWorker?.register('sw.js');
