// Fills ds.html: every demo is shown once in light and once in dark.
import { setupStepper } from './stepper.js';
import { renderChart } from './chart.js';

const status = document.getElementById('status');
const announce = (text) => { status.textContent = text; };
const tokenValue = (el, name) => getComputedStyle(el).getPropertyValue(name).trim();

function rgb(pane, token) {
  const probe = pane.appendChild(document.createElement('i'));
  probe.style.color = `var(${token})`;
  const channels = getComputedStyle(probe).color.match(/[\d.]+/g).slice(0, 3).map(Number);
  probe.remove();
  return channels;
}
const hex = (channels) => `#${channels.map((c) => c.toString(16).padStart(2, '0')).join('').toUpperCase()}`;

function luminance(channels) {
  const [r, g, b] = channels.map((c) => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a, b) {
  const [light, dark] = [luminance(a), luminance(b)].sort((m, n) => n - m);
  return (light + 0.05) / (dark + 0.05);
}

const list = (rows) => `<ul class="card">${rows.map((row) => `<li><div class="row">${row}</div></li>`).join('')}</ul>`;

const COLOURS = [
  ['--bg', 'Page'], ['--surface', 'Cards and inputs'], ['--border', 'Dividers and tracks'],
  ['--text', 'Text'], ['--text-muted', 'Meta text, input outlines'],
  ['--accent', 'Progress, primary button, active state'], ['--warn', 'Prompt only'],
];
const PAIRS = [
  ['--text', '--bg', 4.5], ['--text', '--surface', 4.5],
  ['--text-muted', '--bg', 4.5], ['--text-muted', '--surface', 4.5],
  ['--accent', '--bg', 4.5], ['--accent', '--surface', 4.5],
  ['--on-accent', '--accent', 4.5],
  ['--warn', '--bg', 4.5], ['--warn', '--surface', 4.5],
  ['--control-border', '--surface', 3], ['--control-border', '--bg', 3],
  ['--accent', '--border', 3],
  ['--border', '--bg', 0], ['--border', '--surface', 0],
];
const TYPE = [
  ['--size-meta', 'Meta', '7-day avg 80.1 kg', 'meta'], ['--size-body', 'Body', 'Last time: 14 kg × 10', ''],
  ['--size-section', 'Section title', 'Posture routine', 'section-title'], ['--size-title', 'Screen title', 'Today', 'title'],
  ['--size-key', 'Key number', '80.4 kg', 'key-number'],
];
const SPACES = ['--space-4', '--space-8', '--space-12', '--space-16', '--space-24', '--space-32'];
const SHAPES = [['--radius-card', 'Card'], ['--radius-control', 'Inputs and buttons'], ['--radius-pill', 'Day toggle']];

const generated = {
  colour: (pane) => list(COLOURS.map(([token, use]) => `
    <span class="swatch"><span class="swatch__box" style="background: var(${token})"></span>
    <span class="row__label">${token}<span class="meta">${use}</span></span></span>
    <span class="row__number">${hex(rgb(pane, token))}</span>`)),

  contrast: (pane) => list(PAIRS.map(([front, back, need]) => {
    const ratio = contrast(rgb(pane, front), rgb(pane, back));
    const result = need ? `${ratio >= need ? 'Passes' : 'Fails'} ${need}:1` : 'Decorative, no minimum';
    return `<span class="row__label">${front}<span class="meta">on ${back}</span></span>
      <span class="row__number" data-result="${need && ratio < need ? 'fail' : 'ok'}">${(Math.floor(ratio * 100) / 100).toFixed(2)}:1 <span class="meta">${result}</span></span>`;
  })),

  type: () => list(TYPE.map(([token, use, sample, style]) => `
    <span class="row__label"><span class="${style}">${sample}</span><span class="meta">${use}, ${token}</span></span>
    <span class="row__number">${tokenValue(document.documentElement, token).match(/\d+/)[0]}</span>`)),

  space: () => list([
    ...SPACES.map((token) => `<span class="row__label">${token}</span><span class="bar" style="width: var(${token})"></span>`),
    ...SHAPES.map(([token, use]) => `<span class="row__label">${token}<span class="meta">${use}</span></span>
      <span class="shape" style="border-radius: var(${token})"></span>`),
  ]),
};

const date = (offset) => new Date(Date.UTC(2027, 0, 1 + offset)).toISOString().slice(0, 10);
const series = (start, drop, wobble) => Array.from({ length: 24 }, (_, i) => i)
  .filter((i) => ![6, 7, 15].includes(i))
  .map((i) => ({ date: date(i), value: start - drop * i + wobble * Math.sin(i * 1.9) }));
const CHARTS = {
  weight: { label: 'Weight', unit: 'kg', points: series(82, 0.11, 0.35), goal: 75 },
  fat: { label: 'Body fat', unit: '%', points: series(22, 0.06, 0.25) },
  projection: {
    label: '7-day average', unit: 'kg', points: series(82, 0.11, 0), goal: 75,
    projected: [{ date: date(0), value: 82 }, { date: date(56), value: 75.6 }],
  },
};

for (const section of document.querySelectorAll('.ds__section')) {
  const panes = section.appendChild(document.createElement('div'));
  panes.className = 'panes';
  const template = section.querySelector('template');

  for (const theme of ['light', 'dark']) {
    const pane = panes.appendChild(document.createElement('div'));
    pane.className = 'pane';
    pane.dataset.theme = theme;
    if (template) pane.append(template.content.cloneNode(true));
    else pane.innerHTML = generated[section.dataset.demo](pane);

    const name = document.createElement('p');
    name.className = 'meta';
    name.textContent = theme === 'light' ? 'Light' : 'Dark';
    pane.prepend(name);

    for (const el of pane.querySelectorAll('[id]')) el.id += `-${theme}`;
    for (const el of pane.querySelectorAll('label[for]')) el.htmlFor += `-${theme}`;
    for (const el of pane.querySelectorAll('[type="radio"]')) el.name += `-${theme}`;
    for (const el of pane.querySelectorAll('nav')) el.setAttribute('aria-label', `Main, ${theme}`);
    for (const el of pane.querySelectorAll('.tabbar a')) {
      el.addEventListener('click', (event) => {
        event.preventDefault();
        el.parentElement.querySelector('[aria-current]').removeAttribute('aria-current');
        el.setAttribute('aria-current', 'page');
      });
    }
    for (const el of pane.querySelectorAll('.stepper')) setupStepper(el, announce);
    for (const el of pane.querySelectorAll('[data-chart]')) renderChart(el, CHARTS[el.dataset.chart]);
  }
}
