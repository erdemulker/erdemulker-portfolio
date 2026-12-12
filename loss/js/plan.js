import { backupText, lastBackup, markBackup, readBackup, restore } from './store.js';
import { shortDate, today } from './format.js';

const days = (n) => `${n} ${n === 1 ? 'day' : 'days'}`;

export function renderPlan(root, announce) {
  root.innerHTML = `
    <h1 class="title">Plan</h1>
    <section class="card stack" aria-labelledby="backup">
      <div>
        <h2 class="section-title" id="backup">Backup</h2>
        <p>Your data is only on this device.</p>
        <p class="meta" data-last></p>
      </div>
      <div class="actions" data-buttons>
        <button type="button" class="button" data-save>Save backup</button>
        <button type="button" class="button" data-pick>Restore</button>
        <input type="file" accept="application/json,.json" aria-label="Backup file" hidden>
      </div>
      <div class="stack" data-confirm hidden>
        <p data-summary></p>
        <div class="actions">
          <button type="button" class="button button--primary" data-restore>Restore</button>
          <button type="button" class="button" data-cancel>Cancel</button>
        </div>
      </div>
      <p data-message hidden></p>
    </section>`;

  const $ = (selector) => root.querySelector(selector);
  const file = $('input');
  let pending;

  function message(text) {
    $('[data-message]').textContent = text;
    $('[data-message]').hidden = !text;
    announce(text);
  }
  function showLast() {
    const date = lastBackup();
    $('[data-last]').textContent = `Last backup: ${date ? shortDate(date) : 'none'}`;
  }
  function confirming(on) {
    $('[data-confirm]').hidden = !on;
    $('[data-buttons]').hidden = on;
    $(on ? '[data-restore]' : '[data-pick]').focus();
  }

  $('[data-save]').addEventListener('click', async () => {
    const backup = new File([backupText()], `lean-plan-${today()}.json`, { type: 'application/json' });
    const isPhone = matchMedia('(pointer: coarse)').matches;
    try {
      if (isPhone && navigator.canShare?.({ files: [backup] })) {
        await navigator.share({ files: [backup] });
      } else {
        const link = document.createElement('a');
        link.href = URL.createObjectURL(backup);
        link.download = backup.name;
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 10000);
      }
      markBackup(today());
      showLast();
      message('');
    } catch (error) {
      if (error.name !== 'AbortError') message('The backup wasn’t saved.');
    }
  });

  $('[data-pick]').addEventListener('click', () => file.click());
  file.addEventListener('change', async () => {
    if (!file.files.length) return;
    try {
      pending = readBackup(await file.files[0].text());
      message('');
      $('[data-summary]').textContent = `Adds ${days(pending.added)} and replaces ${days(pending.replaced)}. Other days stay as they are.`;
      confirming(true);
    } catch (error) {
      message(error.message);
    }
    file.value = '';
  });
  $('[data-cancel]').addEventListener('click', () => confirming(false));
  $('[data-restore]').addEventListener('click', () => {
    try {
      restore(pending);
      confirming(false);
      message('Restored');
    } catch {
      message('Not restored. This browser’s storage is full or blocked.');
    }
  });

  showLast();
}
