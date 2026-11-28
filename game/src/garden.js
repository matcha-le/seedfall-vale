// Seeds and what they become. A seed planted on soil rises as a sprig; after a few seconds it matures
// into a tree where the sky is open above it, or into a bloom where something already stands over it.
// Trees are hardy and throw shade; blooms are the rich crop, and only a bloom under a leaf canopy is
// sheltered from the frost that ends the day.
import {
  AIR,
  BARK,
  BLOOM,
  CANOPY,
  FROST,
  GROW_SECONDS,
  SHELTER_HEIGHT,
  SHELTER_SPREAD,
  SPRIG,
  TREE_HEADROOM,
  TREE_TRUNK,
  VALUE,
} from './config.js';

export function createGarden(world) {
  /** Every planted seed, in the order it went into the soil. */
  const plants = [];

  /** Put a sprig in an empty cell over soil. False when the cell cannot take one. */
  function plant(x, y, z) {
    if (!world.plantable(x, y, z)) return false;
    world.set(x, y, z, SPRIG);
    plants.push({ x, y, z, age: 0, kind: 'sprig', sheltered: false });
    return true;
  }

  /** Whether the column above a sprig has room for a trunk and a crown. */
  function openAbove(x, y, z) {
    for (let i = 1; i <= TREE_HEADROOM; i += 1) if (world.get(x, y + i, z) !== AIR) return false;
    return true;
  }

  /** Mature one sprig whose fate was already decided: a tree where it can stand, else a bloom. */
  function mature(cell, wantsTree) {
    if (world.get(cell.x, cell.y, cell.z) !== SPRIG) {
      cell.kind = 'gone';
      return;
    }
    if (wantsTree) {
      world.buildTree(cell.x, cell.y, cell.z, TREE_TRUNK);
      cell.kind = 'tree';
    } else {
      world.set(cell.x, cell.y, cell.z, BLOOM);
      cell.kind = 'bloom';
    }
  }

  /** Whether a canopy stands above a plant, close enough to shade it and to keep the frost off it. */
  function underCanopy(cell) {
    for (let dy = 2; dy <= SHELTER_HEIGHT; dy += 1) {
      for (let dz = -SHELTER_SPREAD; dz <= SHELTER_SPREAD; dz += 1) {
        for (let dx = -SHELTER_SPREAD; dx <= SHELTER_SPREAD; dx += 1) {
          if (world.get(cell.x + dx, cell.y + dy, cell.z + dz) === CANOPY) return true;
        }
      }
    }
    return false;
  }

  /**
   * Grow every sprig that is due, and forget plants whose block was dug away. A whole batch decides
   * tree or bloom from the shade that was over it before any of the batch grew, so the order the
   * seeds went into the soil never changes the garden: open ground makes trees, shade makes blooms.
   */
  function update(dt) {
    let changed = false;
    const due = [];
    for (const cell of plants) {
      if (cell.kind === 'tree' || cell.kind === 'bloom') {
        const id = world.get(cell.x, cell.y, cell.z);
        if (id !== BARK && id !== BLOOM && id !== FROST) cell.kind = 'gone';
        continue;
      }
      if (cell.kind !== 'sprig') continue;
      cell.age += dt;
      // The decision is taken against the world before this batch grows: shade and headroom now, not
      // after a neighbour's crown has already gone up.
      if (cell.age >= GROW_SECONDS) due.push({ cell, wantsTree: !underCanopy(cell) && openAbove(cell.x, cell.y, cell.z) });
    }
    for (const { cell, wantsTree } of due) {
      mature(cell, wantsTree);
      changed = true;
    }
    return changed;
  }

  /** The garden as the HUD and the frost see it. */
  function survey() {
    let trees = 0;
    let blooms = 0;
    let sheltered = 0;
    let withered = 0;
    let growing = 0;
    for (const cell of plants) {
      if (cell.kind === 'sprig') growing += 1;
      if (cell.kind === 'tree') trees += 1;
      if (cell.kind === 'bloom') {
        blooms += 1;
        cell.sheltered = underCanopy(cell);
        if (cell.sheltered) sheltered += 1;
      }
      if (cell.kind === 'withered') withered += 1;
    }
    return {
      trees,
      blooms,
      sheltered,
      withered,
      growing,
      value: trees * VALUE.tree + sheltered * VALUE.bloom,
      atRisk: blooms - sheltered,
    };
  }

  /** The frost: every unsheltered bloom and every unfinished sprig freezes. Returns the final survey. */
  function frost() {
    for (const cell of plants) {
      if (cell.kind === 'sprig' || cell.kind === 'bloom') {
        if (cell.kind === 'bloom' && underCanopy(cell)) {
          cell.sheltered = true;
          continue;
        }
        world.set(cell.x, cell.y, cell.z, FROST);
        cell.kind = 'withered';
      }
    }
    return survey();
  }

  /** Forget every plant, for a fresh island. */
  function reset() {
    plants.length = 0;
  }

  return { plant, update, survey, frost, reset, plants };
}
