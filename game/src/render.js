// The view: one three.js scene holding the island's merged mesh, a second additive pass for the parts
// that shine, a warm sun with real shadows, a hemisphere fill, a sky that runs from noon through dusk
// into the frost night, and two small particle effects (sprout sparkles and night snow). It draws; it
// never decides a rule.
import { SKY } from './config.js';
import { buildGeometry } from './mesher.js';

const DAY = { sky: SKY.day, fog: 90 };
const DUSK = { sky: SKY.dusk, fog: 62 };
/** How many snowflakes drift over the vale at night. */
const FLAKES = 900;

/** A repeatable 0..1 from two integers, so a sparkle burst looks the same every time it is made. */
function scatter(a, b) {
  const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453;
  return v - Math.floor(v);
}

export function createRenderer(canvas) {
  const THREE = window.THREE;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(72, 1, 0.08, 400);
  camera.rotation.order = 'YXZ';
  scene.background = new THREE.Color(SKY.day);
  scene.fog = new THREE.Fog(SKY.day, 70, 165);

  const hemi = new THREE.HemisphereLight(0xe7f5ff, 0x5b6a44, 1.5);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xfff0d0, 1.7);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0009;
  sun.shadow.normalBias = 0.035;
  const span = 30;
  Object.assign(sun.shadow.camera, { left: -span, right: span, top: span, bottom: -span, near: 1, far: 170 });
  sun.target.position.set(22, 16, 22);
  sun.position.set(-8, 62, 46);
  scene.add(sun, sun.target);

  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  const glowMaterial = new THREE.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.25,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  let mesh = null;
  let glowMesh = null;
  let geometry = null;

  const highlight = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(1.03, 1.03, 1.03)),
    new THREE.LineBasicMaterial({ color: 0xffe9a8, transparent: true, opacity: 0.95, depthTest: false }),
  );
  highlight.visible = false;
  highlight.renderOrder = 2;
  scene.add(highlight);

  const sky = new THREE.Color();
  const tint = new THREE.Color();
  const dayColour = new THREE.Color(DAY.sky);
  const duskColour = new THREE.Color(DUSK.sky);
  const nightColour = new THREE.Color(SKY.night);

  // ---------------------------------------------------------------- snow
  const flakePositions = new Float32Array(FLAKES * 3);
  for (let i = 0; i < FLAKES; i += 1) {
    flakePositions[i * 3] = 22 + (scatter(i, 1) - 0.5) * 62;
    flakePositions[i * 3 + 1] = scatter(i, 2) * 46 + 2;
    flakePositions[i * 3 + 2] = 22 + (scatter(i, 3) - 0.5) * 62;
  }
  const flakeGeometry = new THREE.BufferGeometry();
  flakeGeometry.setAttribute('position', new THREE.BufferAttribute(flakePositions, 3));
  const snowMaterial = new THREE.PointsMaterial({
    color: 0xe8f4ff,
    size: 0.24,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    sizeAttenuation: true,
  });
  const snow = new THREE.Points(flakeGeometry, snowMaterial);
  snow.frustumCulled = false;
  scene.add(snow);
  let snowfall = 0;

  // ---------------------------------------------------------------- sparkles
  const bursts = [];

  /** A short-lived puff of light at a cell, for a seed rising, a plant finishing or a bloom freezing. */
  function burst(x, y, z, color, count = 14, life = 1.15, spread = 0.75) {
    const positions = new Float32Array(count * 3);
    const velocities = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      const a = scatter(i + 1, 4) * Math.PI * 2;
      const b = scatter(i + 1, 5) * Math.PI;
      const r = spread * (0.35 + scatter(i + 1, 6) * 0.65);
      positions[i * 3] = x + Math.sin(b) * Math.cos(a) * r;
      positions[i * 3 + 1] = y + scatter(i + 1, 7) * 0.3;
      positions[i * 3 + 2] = z + Math.sin(b) * Math.sin(a) * r;
      velocities[i * 3] = Math.cos(a) * 0.9;
      velocities[i * 3 + 1] = 0.9 + scatter(i + 1, 8) * 1.4;
      velocities[i * 3 + 2] = Math.sin(a) * 0.9;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color,
      size: 0.14,
      transparent: true,
      opacity: 1,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true,
    });
    const points = new THREE.Points(geo, mat);
    points.frustumCulled = false;
    scene.add(points);
    bursts.push({ points, geo, mat, velocities, life, max: life });
  }

  /** Advance the sparkles and the falling snow. */
  function updateEffects(dt) {
    for (let i = bursts.length - 1; i >= 0; i -= 1) {
      const entry = bursts[i];
      const pos = entry.geo.getAttribute('position');
      for (let p = 0; p < pos.count; p += 1) {
        entry.velocities[p * 3 + 1] -= 1.6 * dt;
        pos.array[p * 3] += entry.velocities[p * 3] * dt;
        pos.array[p * 3 + 1] += entry.velocities[p * 3 + 1] * dt;
        pos.array[p * 3 + 2] += entry.velocities[p * 3 + 2] * dt;
      }
      pos.needsUpdate = true;
      entry.life -= dt;
      entry.mat.opacity = Math.max(0, entry.life / entry.max);
      if (entry.life <= 0) {
        scene.remove(entry.points);
        entry.geo.dispose();
        entry.mat.dispose();
        bursts.splice(i, 1);
      }
    }
    if (snowMaterial.opacity > 0.01) {
      snowfall += dt;
      snow.position.y = -((snowfall * 1.9) % 24);
      snow.position.x = Math.sin(snowfall * 0.25) * 1.2;
    }
  }

  /** Swap the island mesh for a fresh build of the world's blocks. */
  function rebuild(world) {
    const data = buildGeometry(world);
    const next = new THREE.BufferGeometry();
    next.setAttribute('position', new THREE.BufferAttribute(data.positions, 3));
    next.setAttribute('normal', new THREE.BufferAttribute(data.normals, 3));
    next.setAttribute('color', new THREE.BufferAttribute(data.colors, 3));
    next.setIndex(new THREE.BufferAttribute(data.indices, 1));
    next.computeBoundingSphere();

    const shine = new THREE.BufferGeometry();
    shine.setAttribute('position', new THREE.BufferAttribute(data.glow.positions, 3));
    shine.setAttribute('color', new THREE.BufferAttribute(data.glow.colors, 3));
    shine.setIndex(new THREE.BufferAttribute(data.glow.indices, 1));
    shine.computeBoundingSphere();

    if (mesh === null) {
      mesh = new THREE.Mesh(next, material);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      scene.add(mesh);
      glowMesh = new THREE.Mesh(shine, glowMaterial);
      glowMesh.renderOrder = 1;
      scene.add(glowMesh);
    } else {
      mesh.geometry.dispose();
      mesh.geometry = next;
      glowMesh.geometry.dispose();
      glowMesh.geometry = shine;
    }
    geometry = next;
  }

  /** Light the scene for `day` in 0..1: noon at 0, dusk at 0.75, the frost night at 1. */
  function setMood(day) {
    if (day < 0.72) {
      sky.copy(dayColour).lerp(duskColour, Math.max(0, (day - 0.4) / 0.32) * 0.75);
      tint.copy(sky);
      sun.intensity = 1.7;
      hemi.intensity = 1.5;
    } else {
      const k = Math.min(1, (day - 0.72) / 0.28);
      sky.copy(duskColour).lerp(nightColour, k);
      tint.copy(sky);
      // Moonlight: dimmer than the sun, but bright enough to read the frozen garden by.
      sun.intensity = 1.7 * (1 - k) + 0.62 * k;
      hemi.intensity = 1.5 * (1 - k) + 0.78 * k;
    }
    scene.background.copy(sky);
    scene.fog.color.copy(tint);
    scene.fog.near = 70 - 20 * Math.min(1, day);
    scene.fog.far = 165 - 42 * Math.min(1, day);
    sun.color.setHex(day > 0.72 ? 0xb6c8ff : 0xfff0d0);
    // Nightbloom halos brighten through dusk until they are the strongest thing in the vale.
    glowMaterial.opacity = 0.2 + 0.75 * Math.min(1, Math.max(0, (day - 0.55) / 0.45));
    snowMaterial.opacity = Math.min(1, Math.max(0, (day - 0.78) / 0.22)) * 0.9;
  }

  function resize() {
    const width = canvas.clientWidth || window.innerWidth;
    const height = canvas.clientHeight || window.innerHeight;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }

  /** Paint one frame from the player's eye, highlighting `target` (or nothing when it is null). */
  function draw(eye, target) {
    camera.position.set(eye.x, eye.y, eye.z);
    camera.rotation.set(eye.pitch, eye.yaw, 0, 'YXZ');
    if (target) {
      highlight.position.set(target.x + 0.5, target.y + 0.5, target.z + 0.5);
      highlight.visible = true;
    } else {
      highlight.visible = false;
    }
    renderer.render(scene, camera);
  }

  resize();
  return {
    rebuild,
    draw,
    setMood,
    resize,
    burst,
    updateEffects,
    camera,
    scene,
    get faceCount() {
      return geometry ? geometry.index.count / 6 : 0;
    },
    get stats() {
      return { calls: renderer.info.render.calls, tris: renderer.info.render.triangles, gl: renderer.getContext().getError() };
    },
  };
}
