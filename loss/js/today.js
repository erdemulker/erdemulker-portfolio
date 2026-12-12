import { LIMITS, deleteWeighIn, saveWeighIn, settings, weighIn, weighIns } from './store.js';
import { amount, fromDay, longDate, shortDate, toDay, today } from './format.js';
import { setupStepper } from './stepper.js';
import { renderChart } from './chart.js';

const stepper = (id, label, unit, { min, max, start }) => `
  <div class="field">
    <label for="${id}">${label}</label>
    <div class="stepper" data-step="0.1" data-min="${min}" data-max="${max}" data-start="${start}" data-unit="${unit}">
      <button type="button" class="stepper__button" data-dir="-1" aria-label="Decrease ${label.toLowerCase()} by 0.1 ${unit}">−</button>
      <label class="stepper__value"><input class="stepper__input" id="${id}" type="text" inputmode="decimal" autocomplete="off" aria-label="${label} in ${unit}" aria-describedby="entry-error"><span class="stepper__unit">${unit}</span></label>
      <button type="button" class="stepper__button" data-dir="1" aria-label="Increase ${label.toLowerCase()} by 0.1 ${unit}">+</button>
    </div>
  </div>`;

const average = (list) => list.reduce((sum, n) => sum + n, 0) / list.length;

export function renderToday(root, announce) {
  const now = today();
  root.innerHTML = `
    <header><h1 class="title">Today</h1><p class="meta" data-today></p></header>
    <section class="card" aria-label="Weight and body fat">
      <div class="actions actions--end" data-done>
        <p data-done-text></p>
        <div class="actions">
          <button type="button" class="button" data-edit>Edit</button>
          <button type="button" class="button" data-other>Other day</button>
        </div>
      </div>
      <form class="stack" data-form novalidate>
        <div class="text-field" data-date-field>
          <label for="date">Date</label>
          <input class="text-input" id="date" type="date" required>
        </div>
        ${stepper('weight', 'Weight', 'kg', LIMITS.weight)}
        ${stepper('fat', 'Body fat', '%', LIMITS.fat)}
        <p id="entry-error" role="alert" hidden></p>
        <button type="submit" class="button button--primary button--block">Save</button>
        <div class="actions">
          <button type="button" class="button" data-form-other>Other day</button>
          <button type="button" class="button" data-cancel>Cancel</button>
          <button type="button" class="button" data-delete>Delete</button>
        </div>
      </form>
    </section>
    <section class="card stack" data-charts aria-label="Trend">
      <figure data-weight-chart></figure>
      <figure data-fat-chart></figure>
    </section>
    <p class="meta" data-empty>No weight logged.</p>`;

  const $ = (selector) => root.querySelector(selector);
  const form = $('[data-form]');
  const dateInput = $('#date');
  const error = $('#entry-error');
  const [weight, fat] = [...root.querySelectorAll('.stepper')].map((el) => setupStepper(el, announce));
  $('[data-today]').textContent = longDate(now);
  dateInput.max = now;

  function fill(date) {
    const saved = weighIn(date);
    // A new day starts from the closest earlier entry, so it only takes a small change.
    const before = weighIns().filter((entry) => entry.date <= date);
    const tenth = (n) => (n === undefined || n === null ? null : Math.round(n * 10) / 10);
    weight.set(saved ? saved.weight : tenth(before.at(-1)?.weight));
    fat.set(saved ? saved.fat : tenth(before.findLast((entry) => entry.fat !== null)?.fat));
    $('[data-delete]').hidden = !saved;
    showError('');
  }

  function showError(text, field) {
    error.textContent = text;
    error.hidden = !text;
    for (const { input } of [weight, fat]) input.setAttribute('aria-invalid', input === field);
    field?.focus();
  }

  // mode: 'done', 'form' or 'other'
  function show(mode, date = now) {
    const logged = Boolean(weighIn(now));
    $('[data-done]').hidden = mode !== 'done';
    form.hidden = mode === 'done';
    $('[data-date-field]').hidden = mode !== 'other';
    $('[data-form-other]').hidden = mode === 'other' || logged;
    $('[data-cancel]').hidden = mode === 'form' && !logged;
    $('[data-done-text]').textContent = 'Logged';
    dateInput.value = date;
    if (mode !== 'done') fill(date);
  }
  const home = () => show(weighIn(now) ? 'done' : 'form');

  function drawCharts() {
    const entries = weighIns();
    $('[data-charts]').hidden = !entries.length;
    $('[data-empty]').hidden = Boolean(entries.length);
    if (!entries.length) return;

    const last = toDay(entries.at(-1).date);
    const week = entries.filter((entry) => toDay(entry.date) > last - 7);
    const range = [entries[0].date, entries.at(-1).date];
    renderChart($('[data-weight-chart]'), {
      label: 'Weight',
      note: week.length > 1 ? `7-day avg ${amount(average(week.map((entry) => entry.weight)), 'kg')}` : '',
      unit: 'kg',
      points: entries.map((entry) => ({ date: entry.date, value: entry.weight })),
      goal: settings().goalWeight,
      range,
    });
    const withFat = entries.filter((entry) => entry.fat !== null);
    $('[data-fat-chart]').hidden = !withFat.length;
    if (withFat.length) {
      renderChart($('[data-fat-chart]'), {
        label: 'Body fat',
        unit: '%',
        points: withFat.map((entry) => ({ date: entry.date, value: entry.fat })),
        range,
      });
    }
  }

  function store(action, message) {
    try {
      action();
    } catch {
      return showError('Not saved. This browser’s storage is full or blocked.');
    }
    home();
    drawCharts();
    announce(message);
    $('[data-done]').hidden ? $('[data-form-other]').focus() : $('[data-edit]').focus();
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const date = dateInput.value;
    const w = weight.read();
    const f = fat.read();
    if (!date || date > now) return showError('Pick today or an earlier date.', dateInput);
    if (!w.ok || w.value === null) return showError(`Enter a weight from ${LIMITS.weight.min} to ${LIMITS.weight.max} kg.`, weight.input);
    if (!f.ok) return showError(`Enter body fat from ${LIMITS.fat.min} to ${LIMITS.fat.max}%, or leave it empty.`, fat.input);
    store(() => saveWeighIn(date, { weight: w.value, fat: f.value }), `Logged ${shortDate(date)}`);
  });
  dateInput.addEventListener('change', () => { if (dateInput.value) fill(dateInput.value); });
  $('[data-edit]').addEventListener('click', () => { show('form'); weight.input.focus(); });
  for (const button of root.querySelectorAll('[data-other], [data-form-other]')) {
    button.addEventListener('click', () => { show('other', fromDay(toDay(now) - 1)); dateInput.focus(); });
  }
  $('[data-cancel]').addEventListener('click', home);
  $('[data-delete]').addEventListener('click', () => {
    const date = dateInput.value;
    if (confirm(`Delete ${shortDate(date)}?`)) store(() => deleteWeighIn(date), `Deleted ${shortDate(date)}`);
  });

  home();
  drawCharts();
}
