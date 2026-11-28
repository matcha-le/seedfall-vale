// The view: one three.js scene holding the island's merged mesh, a warm sun with real shadows, a
// hemisphere fill and a sky that runs from noon through dusk to the frost night. It draws; it never
// decides a rule.
import { SKY } from './config.js';
import { buildGeometry } from './mesher.js';

const DAY = { sky: SKY.day, fog: 90 };
const DUSK = { sky: SKY.dusk, fog: 62 };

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

  const hemi = new THREE.HemisphereLight(0xe7f5ff, 0x5b6a44, 1.4);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xfff0d0, 1.55);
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
  let mesh = null;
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

  /** Swap the island mesh for a fresh build of the world's blocks. */
  function rebuild(world) {
    const data = buildGeometry(world);
    const next = new THREE.BufferGeometry();
    next.setAttribute('position', new THREE.BufferAttribute(data.positions, 3));
    next.setAttribute('normal', new THREE.BufferAttribute(data.normals, 3));
    next.setAttribute('color', new THREE.BufferAttribute(data.colors, 3));
    next.setIndex(new THREE.BufferAttribute(data.indices, 1));
    next.computeBoundingSphere();
    if (mesh === null) {
      mesh = new THREE.Mesh(next, material);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      scene.add(mesh);
    } else {
      mesh.geometry.dispose();
      mesh.geometry = next;
    }
    geometry = next;
  }

  /** Light the scene for `day` in 0..1: noon at 0, dusk at 0.75, the frost night at 1. */
  function setMood(day) {
    if (day < 0.72) {
      sky.copy(dayColour).lerp(duskColour, Math.max(0, (day - 0.4) / 0.32) * 0.75);
      tint.copy(sky);
      sun.intensity = 1.55;
      hemi.intensity = 1.4;
    } else {
      const k = Math.min(1, (day - 0.72) / 0.28);
      sky.copy(duskColour).lerp(nightColour, k);
      tint.copy(sky);
      sun.intensity = 1.55 * (1 - k) + 0.32 * k;
      hemi.intensity = 1.4 * (1 - k) + 0.45 * k;
    }
    scene.background.copy(sky);
    scene.fog.color.copy(tint);
    scene.fog.near = 70 - 18 * Math.min(1, day);
    scene.fog.far = 165 - 40 * Math.min(1, day);
    sun.color.setHex(day > 0.72 ? 0x9fb6e8 : 0xfff0d0);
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
