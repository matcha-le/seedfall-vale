// The page's own voice: the four counters, the hotbar, the warning line, the little message that
// pops when something happens, and the title and nightfall screens. It reads the game's numbers and
// writes them into the DOM; it never changes a value of its own.
import { BEST_KEY, BLOCKS, HOTBAR } from './config.js';

export function createHud() {
  const byId = (id) => document.getElementById(id);
  const dom = {
    hud: byId('hud'),
    title: byId('title'),
    night: byId('night'),
    start: byId('start'),
    restart: byId('restart'),
    bar: byId('bar'),
    seeds: byId('seeds'),
    placed: byId('placed'),
    value: byId('value'),
    time: byId('time'),
    warn: byId('warn'),
    toast: byId('toast'),
    resume: byId('resume'),
    hint: byId('hint'),
    finalScore: byId('final-score'),
    finalWord: byId('final-word'),
    finalTrees: byId('final-trees'),
    finalSheltered: byId('final-sheltered'),
    finalWithered: byId('final-withered'),
    finalPlaced: byId('final-placed'),
    bestTitle: byId('best-title'),
    bestNight: byId('best-night'),
  };

  const slots = HOTBAR.map((item, index) => {
    const slot = document.createElement('div');
    slot.className = 'slot';
    const swatch = document.createElement('div');
    swatch.className = 'swatch';
    swatch.style.background = item.block < 0 ? BLOCKS[6].top : BLOCKS[item.block].top;
    const label = document.createElement('div');
    label.textContent = item.label;
    const key = document.createElement('div');
    key.className = 'key';
    key.textContent = String(index + 1);
    const count = document.createElement('div');
    count.className = 'count';
    slot.append(swatch, label, key, count);
    dom.bar.append(slot);
    return { slot, count };
  });

  const shown = {};
  let toastTimer = 0;

  function setText(node, key, next) {
    if (shown[key] === next) return;
    node.textContent = String(next);
    shown[key] = next;
  }

  function best() {
    try {
      return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
    } catch {
      return 0;
    }
  }

  function recordBest(score) {
    if (score <= best()) return false;
    try {
      window.localStorage.setItem(BEST_KEY, String(score));
    } catch {
      // Storage can be off: the best then lasts this visit only.
    }
    return true;
  }

  /** Bring every number on screen up to date with the run. */
  function update(run) {
    setText(dom.seeds, 'seeds', run.seeds);
    setText(dom.placed, 'placed', run.placed);
    setText(dom.value, 'value', run.value);
    const left = Math.max(0, Math.ceil(run.time));
    setText(dom.time, 'time', `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`);

    if (shown.slot !== run.slot) {
      slots.forEach((entry, index) => entry.slot.classList.toggle('active', index === run.slot));
      shown.slot = run.slot;
    }
    if (shown.seedCount !== run.seeds) {
      slots.forEach((entry, index) => {
        entry.count.textContent = HOTBAR[index].block < 0 ? String(run.seeds) : '';
      });
      shown.seedCount = run.seeds;
    }

    // The frost line: what nightfall would take from the garden as it stands right now.
    let warning = '';
    if (run.atRisk > 0) warning = `${run.atRisk} bloom${run.atRisk === 1 ? '' : 's'} will not survive the frost: grow leaves over them`;
    else if (run.growing > 0) warning = `${run.growing} seed${run.growing === 1 ? '' : 's'} growing`;
    else if (run.sheltered > 0) warning = `${run.sheltered} bloom${run.sheltered === 1 ? '' : 's'} sheltered under leaves`;
    if (shown.warning !== warning) {
      dom.warn.textContent = warning;
      dom.warn.classList.toggle('hidden', warning === '');
      dom.warn.classList.toggle('danger', run.atRisk > 0);
      shown.warning = warning;
    }
    if (run.message) toast(run.message);
    run.message = '';
  }

  function toast(text) {
    dom.toast.textContent = text;
    dom.toast.classList.add('show');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => dom.toast.classList.remove('show'), 1700);
  }

  function showTitle(isBest) {
    dom.title.classList.remove('hidden');
    dom.hud.classList.add('hidden');
    dom.night.classList.add('hidden');
    dom.resume.classList.add('hidden');
    dom.bestTitle.textContent = isBest > 0 ? `Best garden so far: ${isBest}` : '';
  }

  function startPlaying() {
    dom.title.classList.add('hidden');
    dom.night.classList.add('hidden');
    dom.hud.classList.remove('hidden');
  }

  function showNight(run, isBest) {
    dom.night.classList.remove('hidden');
    dom.hud.classList.add('hidden');
    dom.resume.classList.add('hidden');
    dom.finalScore.textContent = String(run.score);
    dom.finalTrees.textContent = String(run.trees);
    dom.finalSheltered.textContent = String(run.sheltered);
    dom.finalWithered.textContent = String(run.withered);
    dom.finalPlaced.textContent = String(run.placed);
    const total = run.sheltered + run.withered;
    dom.finalWord.textContent =
      total === 0
        ? 'No blooms stood when the frost came. Trees alone keep the vale.'
        : run.withered === 0
          ? 'Every bloom stood under leaves. A garden worth keeping.'
          : `${run.withered} bloom${run.withered === 1 ? '' : 's'} withered without shelter.`;
    dom.bestNight.textContent = isBest ? 'A new best garden.' : best() > 0 ? `Best garden so far: ${best()}` : '';
  }

  function setLocked(locked, playing) {
    dom.resume.classList.toggle('hidden', locked || !playing);
  }

  return { dom, update, toast, showTitle, startPlaying, showNight, setLocked, recordBest, best };
}
