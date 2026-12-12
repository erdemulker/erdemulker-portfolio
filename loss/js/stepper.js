// Number input with − and + buttons. Accepts "83.4" and "83,4".
// Hold a button to keep changing. An empty field starts from data-start.

const HOLD_DELAY = 400;
const HOLD_EVERY = 70;

export function parseNumber(text) {
  const clean = text.trim().replace(',', '.');
  return /^\d+(\.\d+)?$|^\.\d+$/.test(clean) ? Number(clean) : null;
}

export function setupStepper(root, announce = () => {}) {
  const input = root.querySelector('input');
  const { unit } = root.dataset;
  const step = Number(root.dataset.step);
  const min = Number(root.dataset.min ?? 0);
  const max = Number(root.dataset.max ?? Infinity);
  const start = Number(root.dataset.start ?? min);
  const places = (n) => (String(n).split('.')[1] ?? '').length;
  const format = (n) => n.toFixed(Math.max(places(step), Math.min(places(n), 2)));
  const fit = () => input.style.setProperty('--chars', Math.max(2, input.value.length));

  // { value, ok }: value is null when empty, ok is false when the text can't be used.
  function read() {
    if (!input.value.trim()) return { value: null, ok: true };
    const value = parseNumber(input.value);
    return { value, ok: value !== null && value >= min && value <= max };
  }
  function set(value) {
    input.value = value === null ? '' : format(value);
    fit();
  }
  let last = read().value;

  function change(dir) {
    const { value, ok } = read();
    const from = ok && value !== null ? value : last;
    const next = from === null ? start : from + step * dir;
    set(last = Math.min(max, Math.max(min, Math.round(next * 100) / 100)));
  }
  const say = () => announce(`${input.value} ${unit}`);

  for (const button of root.querySelectorAll('[data-dir]')) {
    const dir = Number(button.dataset.dir);
    let timer;
    let held = false;
    const stop = () => {
      clearTimeout(timer);
      if (held) say();
    };
    const repeat = () => {
      held = true;
      change(dir);
      timer = setTimeout(repeat, HOLD_EVERY);
    };
    button.addEventListener('pointerdown', (event) => {
      held = false;
      clearTimeout(timer);
      if (event.button === 0) timer = setTimeout(repeat, HOLD_DELAY);
    });
    for (const type of ['pointerup', 'pointercancel', 'pointerleave']) button.addEventListener(type, stop);
    button.addEventListener('contextmenu', (event) => event.preventDefault());
    button.addEventListener('click', (event) => {
      // The click that ends a hold has already been counted. Keyboard clicks have detail 0.
      if (held && event.detail !== 0) return void (held = false);
      change(dir);
      say();
    });
  }
  input.addEventListener('input', fit);
  input.addEventListener('focus', () => input.select());
  // Text that can't be used stays as typed, so the person can fix it.
  input.addEventListener('change', () => {
    const { value, ok } = read();
    if (ok && value !== null) set(last = value);
  });

  fit();
  return { input, read, set: (value) => set(last = value) };
}
