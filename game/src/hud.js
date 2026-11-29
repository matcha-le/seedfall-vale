// The page's own voice: the three counters that matter (seeds, garden value, frost clock), the line
// that says what the garden still needs, the hotbar, the little message that pops when something
// happens, the frost veil, and the title and nightfall screens. It reads the game's numbers and
// writes them into the DOM; it never changes a value of its own.
import { BEST_KEY, BLOCKS, HOTBAR, VALUE } from './config.js';

export function createHud() {
  const byId = (id) => document.getElementById(id);
  const dom = {
    hud: byId('hud'),
    title: byId('title'),
    night: byId('night'),
    frost: byId('frost'),
    start: byId('start'),
    restart: byId('restart'),
    bar: byId('bar'),
    seeds: byId('seeds'),
    value: byId('value'),
    gardenSub: byId('garden-sub'),
    time: byId('time'),
    clock: byId('clock'),
    warn: byId('warn'),
    toast: byId('toast'),
    resume: byId('resume'),
    hint: byId('hint'),
    finalScore: byId('final-score'),
    finalWord: byId('final-word'),
    finalTrees: byId('final-trees'),
    finalBushes: byId('final-bushes'),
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
    swatch.style.background = item.block < 0 ? BLOCKS[11].top : BLOCKS[item.block].top;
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
    const before = best();
    if (score <= before) return false;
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
    setText(dom.value, 'value', run.value.toLocaleString('en-US'));
    const left = Math.max(0, Math.ceil(run.time));
    setText(dom.time, 'time', `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`);
    dom.clock.classList.toggle('urgent', left <= 20 && run.mode !== 'night');

    // A one-line read of the garden as it stands.
    const plants = [];
    if (run.trees > 0) plants.push(`${run.trees} tree${run.trees === 1 ? '' : 's'}`);
    if (run.bushes > 0) plants.push(`${run.bushes} bush${run.bushes === 1 ? '' : 'es'}`);
    if (run.sheltered > 0) plants.push(`${run.sheltered} sheltered`);
    if (run.growing > 0) plants.push(`${run.growing} growing`);
    setText(dom.gardenSub, 'gardenSub', plants.length === 0 ? 'plant a seed' : plants.join(' · '));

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
    if (run.atRisk > 0) {
      warning = `${run.atRisk} bloom${run.atRisk === 1 ? '' : 's'} would freeze — grow leaves above for shelter`;
    } else if (run.growing > 0) {
      warning = `${run.growing} seed${run.growing === 1 ? '' : 's'} growing…`;
    } else if (run.sheltered > 0) {
      warning = `${run.sheltered} bloom${run.sheltered === 1 ? '' : 's'} safe under leaves`;
    }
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

  /** Show or hide the frost veil that creeps in over the view at nightfall. */
  function setFrost(visible) {
    dom.frost.classList.toggle('show', visible);
    dom.frost.classList.toggle('hidden', !visible);
  }

  function showTitle(isBest) {
    dom.title.classList.remove('hidden');
    dom.hud.classList.add('hidden');
    dom.night.classList.add('hidden');
    dom.resume.classList.add('hidden');
    dom.frost.classList.remove('show');
    dom.frost.classList.add('hidden');
    dom.bestTitle.textContent = isBest > 0 ? `Best garden so far: ${isBest}` : '';
  }

  function startPlaying() {
    dom.title.classList.add('hidden');
    dom.night.classList.add('hidden');
    dom.hud.classList.remove('hidden');
    dom.frost.classList.remove('show');
    dom.frost.classList.add('hidden');
  }

  function showNight(run, isBest) {
    dom.night.classList.remove('hidden');
    dom.hud.classList.add('hidden');
    dom.resume.classList.add('hidden');
    dom.finalScore.textContent = String(run.score);
    dom.finalTrees.textContent = String(run.trees);
    dom.finalBushes.textContent = String(run.bushes);
    dom.finalSheltered.textContent = String(run.sheltered);
    dom.finalWithered.textContent = String(run.withered);
    dom.finalPlaced.textContent = String(run.placed);
    dom.finalWord.textContent =
      run.score === 0
        ? 'The frost took the whole garden. Plant hardy trees first, then blooms in their shade.'
        : run.withered === 0
          ? `Every bloom stood under leaves. Each nightbloom paid ${VALUE.nightbloom} points of shelter.`
          : `${run.withered} bloom${run.withered === 1 ? '' : 's'} withered without shelter. Flowers under leaves are worth ${VALUE.nightbloom}.`;
    dom.bestNight.textContent = isBest ? 'A new best garden.' : best() > 0 ? `Best garden so far: ${best()}` : '';
  }

  function setLocked(locked, playing) {
    dom.resume.classList.toggle('hidden', locked || !playing);
  }

  return { dom, update, toast, setFrost, showTitle, startPlaying, showNight, setLocked, recordBest, best };
}
