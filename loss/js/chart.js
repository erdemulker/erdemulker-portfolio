// Single-line chart with an optional goal and projected path.
// All sizes and colours come from tokens through CSS.

const NS = 'http://www.w3.org/2000/svg';
const DAY = 86400000;
const toDay = (iso) => Date.parse(`${iso}T00:00:00Z`) / DAY;
const shortDate = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const dateText = (iso) => shortDate.format(new Date(`${iso}T00:00:00Z`));

function svgEl(name, attrs = {}, text) {
  const el = document.createElementNS(NS, name);
  for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value);
  if (text !== undefined) el.textContent = text;
  return el;
}

function ticksFor(low, high) {
  const step = [0.5, 1, 2, 5, 10, 20, 50].find((s) => (high - low) / s <= 3) ?? 100;
  const start = Math.floor(low / step) * step;
  const end = Math.ceil(high / step) * step;
  const ticks = [];
  for (let t = start; t <= end + step / 2; t += step) ticks.push(t);
  return ticks;
}

// options: { label, unit, points: [{ date, value }], goal, projected: [{ date, value }] }
export function renderChart(root, { label, unit, points, goal, projected = [] }) {
  const amount = (n) => `${n.toFixed(1)}${unit === '%' ? '' : ' '}${unit}`;
  const tickText = (n) => `${n}${unit === '%' ? '' : ' '}${unit}`;

  root.classList.add('chart');
  root.innerHTML = `
    <div class="chart__head">
      <span data-label></span>
      <span><span class="meta" data-date></span> <span class="chart__value" data-value></span></span>
    </div>
    <div class="chart__plot" aria-hidden="true"></div>
    <div class="sr-only"><table><caption></caption>
      <thead><tr><th scope="col">Date</th><th scope="col"></th></tr></thead><tbody></tbody></table></div>`;
  const $ = (selector) => root.querySelector(selector);
  $('[data-label]').textContent = label;
  $('caption').textContent = goal === undefined ? label : `${label}, goal ${amount(goal)}`;
  $('th:last-child').textContent = label;
  for (const p of points) {
    const row = $('tbody').insertRow();
    row.insertCell().textContent = dateText(p.date);
    row.insertCell().textContent = amount(p.value);
  }

  const plot = $('.chart__plot');
  const latest = points.length - 1;
  let x, y, marker;

  function select(index) {
    const p = points[index];
    $('[data-date]').textContent = dateText(p.date);
    $('[data-value]').textContent = amount(p.value);
    marker?.setAttribute('cx', x(toDay(p.date)));
    marker?.setAttribute('cy', y(p.value));
  }

  function draw() {
    const { width, height } = plot.getBoundingClientRect();
    if (!width) return;
    const svg = svgEl('svg', { viewBox: `0 0 ${width} ${height}` });
    plot.replaceChildren(svg);

    const css = getComputedStyle(root);
    const gap = parseFloat(css.getPropertyValue('--space-8'));
    const all = [...points, ...projected];
    const values = all.map((p) => p.value).concat(goal ?? []);
    const days = all.map((p) => toDay(p.date));
    const ticks = ticksFor(Math.min(...values), Math.max(...values));
    const [low, high] = [ticks[0], ticks.at(-1)];
    const [first, last] = [Math.min(...days), Math.max(...days)];

    const tickLabels = ticks.map((t) => svg.appendChild(svgEl('text', { 'text-anchor': 'end' }, tickText(t))));
    const textHeight = tickLabels[0].getBBox().height;
    // Same gutter for kg and %, so stacked charts share their dates.
    const widest = svg.appendChild(svgEl('text', {}, '100 kg'));
    const left = Math.max(widest.getBBox().width, ...tickLabels.map((t) => t.getBBox().width)) + gap;
    widest.remove();
    const right = width - gap;
    const top = textHeight / 2;
    const bottom = height - textHeight - gap;
    x = (day) => (first === last ? (left + right) / 2 : left + ((day - first) / (last - first)) * (right - left));
    y = (value) => bottom - ((value - low) / (high - low)) * (bottom - top);

    ticks.forEach((t, i) => {
      tickLabels[i].setAttribute('x', left - gap);
      tickLabels[i].setAttribute('y', y(t));
      tickLabels[i].setAttribute('dominant-baseline', 'central');
      svg.append(svgEl('line', { class: 'chart__grid', x1: left, x2: right, y1: y(t), y2: y(t) }));
    });

    const iso = (day) => new Date(day * DAY).toISOString().slice(0, 10);
    svg.append(svgEl('text', { x: left, y: height - gap / 2 }, dateText(iso(first))));
    if (first !== last) {
      svg.append(svgEl('text', { x: right, y: height - gap / 2, 'text-anchor': 'end' }, dateText(iso(last))));
    }

    const path = (list) => list.map((p, i) => `${i ? 'L' : 'M'}${x(toDay(p.date))} ${y(p.value)}`).join('');
    if (goal !== undefined) {
      svg.append(svgEl('line', { class: 'chart__goal', x1: left, x2: right, y1: y(goal), y2: y(goal) }));
      svg.append(svgEl('text', { x: left + gap, y: y(goal) - gap }, `Goal ${tickText(goal)}`));
    }
    if (projected.length) {
      svg.append(svgEl('path', { class: 'chart__projected', d: path(projected) }));
      // Sit the label above the highest bit of path it covers, so they never touch.
      const name = svg.appendChild(svgEl('text', { x: right, 'text-anchor': 'end' }, 'Projected'));
      const [a, b] = projected.slice(-2);
      const slope = (y(b.value) - y(a.value)) / (x(toDay(b.date)) - x(toDay(a.date)));
      const atLabelStart = y(b.value) - slope * name.getBBox().width;
      name.setAttribute('y', Math.min(y(b.value), atLabelStart) - gap);
    }
    svg.append(svgEl('path', { class: 'chart__line', d: path(points) }));
    marker = svg.appendChild(svgEl('circle', { class: 'chart__point' }));
    select(latest);
  }

  function nearest(event) {
    const at = event.clientX - plot.getBoundingClientRect().left;
    let best = 0;
    points.forEach((p, i) => {
      if (Math.abs(x(toDay(p.date)) - at) < Math.abs(x(toDay(points[best].date)) - at)) best = i;
    });
    select(best);
  }
  plot.addEventListener('pointerdown', nearest);
  plot.addEventListener('pointermove', nearest);
  plot.addEventListener('pointerleave', () => select(latest));
  new ResizeObserver(draw).observe(plot);
}
