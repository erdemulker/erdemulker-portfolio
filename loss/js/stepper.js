// Number input with − and + buttons. Accepts "83.4" and "83,4".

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

  for (const button of root.querySelectorAll('[data-dir]')) {
    button.addEventListener('click', () => {
      const { value, ok } = read();
      const from = ok && value !== null ? value : last;
      if (from === null) return input.focus();
      last = Math.min(max, Math.max(min, Math.round((from + step * Number(button.dataset.dir)) * 100) / 100));
      set(last);
      announce(`${input.value} ${unit}`);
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
