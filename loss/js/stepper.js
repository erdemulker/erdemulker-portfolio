// Number input with − and + buttons. Accepts "83.4" and "83,4".

export function parseNumber(text) {
  const clean = text.trim().replace(',', '.');
  return /^\d+(\.\d+)?$|^\.\d+$/.test(clean) ? Number(clean) : null;
}

export function setupStepper(root, announce = () => {}) {
  const input = root.querySelector('input');
  const unit = root.dataset.unit;
  const step = Number(root.dataset.step);
  const min = Number(root.dataset.min ?? 0);
  const max = Number(root.dataset.max ?? Infinity);
  const places = (n) => (String(n).split('.')[1] ?? '').length;
  const format = (n) => n.toFixed(Math.max(places(step), Math.min(places(n), 2)));
  let value = parseNumber(input.value) ?? min;

  const fit = () => input.style.setProperty('--chars', Math.max(2, input.value.length));

  function set(next) {
    value = Math.min(max, Math.max(min, next));
    input.value = format(value);
    fit();
    root.dispatchEvent(new CustomEvent('value', { detail: value, bubbles: true }));
  }

  for (const button of root.querySelectorAll('[data-dir]')) {
    button.addEventListener('click', () => {
      const current = parseNumber(input.value) ?? value;
      set(Math.round((current + step * Number(button.dataset.dir)) * 100) / 100);
      announce(`${input.value} ${unit}`);
    });
  }
  fit();
  input.addEventListener('input', fit);
  input.addEventListener('focus', () => input.select());
  input.addEventListener('change', () => set(parseNumber(input.value) ?? value));
}
