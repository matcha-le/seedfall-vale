// Seeds and what they become. A seed planted on soil climbs through two visible stages, then matures
// into whatever its place allows: open sky grows a tree or a bush, a roof of leaves grows a glowing
// nightbloom, and any other roof (slate, planks) grows an exposed pink bloom. Trees and bushes are
// hardy; blooms only live through the frost when leaves stand over them.
import {
  AIR,
  BARK,
  BLOOM,
  BUSH,
  BUSH_SHARE,
  CANOPY,
  FROST,
  GROW_SECONDS,
  LEAFY,
  NIGHTBLOOM,
  SHELTER_HEIGHT,
  SHELTER_SPREAD,
  SHOOT,
  SPRIG,
  STAGE_LEAF,
  STAGE_SHOOT,
  TREE_HEADROOM,
  TREE_TRUNK,
  VALUE,
} from './config.js';
import { hashCell } from './random.js';

export function createGarden(world) {
  /** Every planted seed, in the order it went into the soil. */
  const plants = [];
  /** Little things that happened this frame, for the sound and the sparkles to pick up. */
  const events = [];

  /** Put a seed in an empty cell over soil. False when the cell cannot take one. */
  function plant(x, y, z) {
    if (!world.plantable(x, y, z)) return false;
    world.set(x, y, z, SPRIG);
    plants.push({ x, y, z, age: 0, kind: 'sprig' });
    events.push({ kind: 'sprout', x, y, z });
    return true;
  }

  /** Whether the column above a seed has room for a trunk and a crown. */
  function openAbove(x, y, z) {
    for (let i = 1; i <= TREE_HEADROOM; i += 1) if (world.get(x, y + i, z) !== AIR) return false;
    return true;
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

  /** The seed is gone if its cell no longer holds a growing plant. */
  function stillGrowing(cell) {
    const id = world.get(cell.x, cell.y, cell.z);
    return id === SPRIG || id === SHOOT || id === LEAFY;
  }

  /**
   * Mature one seed whose fate was decided against the world before any of this batch grew: leaves
   * over it make a nightbloom, open sky makes a tree (or, by the soil's own steady dice, a bush), and
   * any other roof makes a bloom that the frost will take.
   */
  function mature(cell, shade, room) {
    if (!stillGrowing(cell)) {
      cell.kind = 'gone';
      return;
    }
    if (shade) {
      world.set(cell.x, cell.y, cell.z, NIGHTBLOOM);
      cell.kind = 'nightbloom';
    } else if (room) {
      if (hashCell(cell.x, cell.y, cell.z, 11) < BUSH_SHARE) {
        world.set(cell.x, cell.y, cell.z, BUSH);
        cell.kind = 'bush';
      } else {
        world.buildTree(cell.x, cell.y, cell.z, TREE_TRUNK);
        cell.kind = 'tree';
      }
    } else {
      world.set(cell.x, cell.y, cell.z, BLOOM);
      cell.kind = 'bloom';
    }
    events.push({ kind: 'grown', plant: cell.kind, x: cell.x, y: cell.y, z: cell.z });
  }

  /**
   * Advance every plant. Growing seeds swap their block as they pass each stage, so the island itself
   * shows the growth; mature plants forget themselves if their block was dug away; and a bloom whose
   * shade has changed turns pale pink or glows cyan to match.
   */
  function update(dt) {
    let changed = false;
    const due = [];
    for (const cell of plants) {
      if (cell.kind === 'sprig') {
        if (!stillGrowing(cell)) {
          cell.kind = 'gone';
          continue;
        }
        cell.age += dt;
        if (cell.age < GROW_SECONDS) {
          // Three looks over four seconds: a tiny sprig, a taller shoot, then a leafy young plant.
          const stage = cell.age >= GROW_SECONDS * STAGE_LEAF ? LEAFY : cell.age >= GROW_SECONDS * STAGE_SHOOT ? SHOOT : SPRIG;
          if (world.get(cell.x, cell.y, cell.z) !== stage) {
            world.set(cell.x, cell.y, cell.z, stage);
            changed = true;
            events.push({ kind: 'rise', x: cell.x, y: cell.y, z: cell.z });
          }
          continue;
        }
        // The decision is taken against the world before this batch grows, so the order the seeds
        // went into the soil never changes the garden.
        due.push({ cell, shade: underCanopy(cell), room: openAbove(cell.x, cell.y, cell.z) });
        continue;
      }
      if (cell.kind === 'bloom' || cell.kind === 'nightbloom') {
        const id = world.get(cell.x, cell.y, cell.z);
        if (id !== BLOOM && id !== NIGHTBLOOM) {
          cell.kind = 'gone';
          continue;
        }
        const shade = underCanopy(cell);
        if (cell.kind === 'bloom' && shade) {
          world.set(cell.x, cell.y, cell.z, NIGHTBLOOM);
          cell.kind = 'nightbloom';
          changed = true;
          events.push({ kind: 'glow', x: cell.x, y: cell.y, z: cell.z });
        } else if (cell.kind === 'nightbloom' && !shade) {
          world.set(cell.x, cell.y, cell.z, BLOOM);
          cell.kind = 'bloom';
          changed = true;
          events.push({ kind: 'fade', x: cell.x, y: cell.y, z: cell.z });
        }
        continue;
      }
      if (cell.kind === 'tree') {
        if (world.get(cell.x, cell.y, cell.z) !== BARK) cell.kind = 'gone';
        continue;
      }
      if (cell.kind === 'bush') {
        if (world.get(cell.x, cell.y, cell.z) !== BUSH) cell.kind = 'gone';
        continue;
      }
    }
    for (const { cell, shade, room } of due) {
      mature(cell, shade, room);
      changed = true;
    }
    return changed;
  }

  /** The garden as the HUD and the frost see it. */
  function survey() {
    let trees = 0;
    let bushes = 0;
    let blooms = 0;
    let sheltered = 0;
    let atRisk = 0;
    let growing = 0;
    let withered = 0;
    let value = 0;
    for (const cell of plants) {
      if (cell.kind === 'sprig') growing += 1;
      else if (cell.kind === 'tree') trees += 1;
      else if (cell.kind === 'bush') bushes += 1;
      else if (cell.kind === 'bloom') {
        blooms += 1;
        atRisk += 1;
      } else if (cell.kind === 'nightbloom') {
        blooms += 1;
        sheltered += 1;
      } else if (cell.kind === 'withered') withered += 1;
    }
    value = trees * VALUE.tree + bushes * VALUE.bush + sheltered * VALUE.nightbloom;
    return { trees, bushes, blooms, sheltered, atRisk, growing, withered, value };
  }

  /**
   * The frost: every unprotected bloom and every unfinished seed freezes over, while trees, bushes and
   * nightblooms stand. Returns the final survey, so the night screen can show what was saved.
   */
  function frost() {
    for (const cell of plants) {
      if (cell.kind === 'sprig' || cell.kind === 'bloom') {
        world.set(cell.x, cell.y, cell.z, FROST);
        cell.kind = 'withered';
        events.push({ kind: 'wither', x: cell.x, y: cell.y, z: cell.z });
      }
    }
    return survey();
  }

  /** Forget every plant, for a fresh island. */
  function reset() {
    plants.length = 0;
    events.length = 0;
  }

  /** Everything that happened since the last call, oldest first. */
  function takeEvents() {
    return events.splice(0, events.length);
  }

  return { plant, update, survey, frost, reset, plants, takeEvents, underCanopy };
}
