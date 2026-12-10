import * as THREE from 'https://esm.sh/three@0.162.0';
import { OrbitControls } from 'https://esm.sh/three@0.162.0/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'https://esm.sh/three@0.162.0/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'https://esm.sh/three@0.162.0/examples/jsm/environments/RoomEnvironment.js';

const MODEL_OWNER = 'Heretoir';
const MODEL_REPO = 'Mazda-RX-7-Tuned-asset';
const SHOTS_OWNER = 'Heretoir';
const SHOTS_REPO = 'Mazda-RX-7-Tuned-ScreenShoot';

const loaderEl = document.getElementById('loader');
const loaderStatus = document.getElementById('loader-status');
const loaderProgress = document.getElementById('loader-progress');
const meshInfo = document.getElementById('mesh-info');
const specInput = document.getElementById('client-spec');

const container = document.getElementById('canvas-wrap');
const scene = new THREE.Scene();

const initW = window.innerWidth;
const initH = window.innerHeight;

const camera = new THREE.PerspectiveCamera(42, initW / initH, 0.05, 500);
camera.position.set(4.5, 1.8, 5.2);

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.setSize(initW, initH);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.4;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
container.appendChild(renderer.domElement);

const pmrem = new THREE.PMREMGenerator(renderer);
const studioEnv = pmrem.fromScene(new RoomEnvironment(), 0.025).texture;
scene.environment = studioEnv;
scene.environmentIntensity = 1.6;

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.autoRotate = true;
controls.autoRotateSpeed = 0.85;
controls.maxPolarAngle = Math.PI * 0.49;

scene.add(new THREE.HemisphereLight(0xeef6ff, 0x0d1320, 1.35));

const mainSoftLight = new THREE.DirectionalLight(0xffffff, 3.8);
mainSoftLight.position.set(5, 9, 6);
mainSoftLight.castShadow = true;
mainSoftLight.shadow.mapSize.set(2048, 2048);
scene.add(mainSoftLight);

const frontFill = new THREE.DirectionalLight(0xe0f2fe, 2.5);
frontFill.position.set(-4, 3.5, 6);
scene.add(frontFill);

const cyanRim = new THREE.PointLight(0x00f0ff, 10, 16);
cyanRim.position.set(-4.5, 2.2, -3.5);
scene.add(cyanRim);

const roseRim = new THREE.PointLight(0xff2a7a, 8, 15);
roseRim.position.set(4.2, 2.0, -3.8);
scene.add(roseRim);

const wheelGlowL = new THREE.PointLight(0x00f0ff, 4.5, 4.5);
const wheelGlowR = new THREE.PointLight(0x00f0ff, 4.5, 4.5);
scene.add(wheelGlowL, wheelGlowR);

const ground = new THREE.Mesh(
  new THREE.CircleGeometry(24, 64),
  new THREE.MeshStandardMaterial({
    color: 0x090d16,
    roughness: 0.16,
    metalness: 0.8
  })
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

const grid = new THREE.GridHelper(28, 44, 0x00f0ff, 0x162033);
grid.position.y = 0.002;
grid.material.transparent = true;
grid.material.opacity = 0.24;
scene.add(grid);

function makeFabricTexture(kind, baseHex, weaveHex) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  if (kind === 'alcantara') {
    for (let i = 0; i < 6000; i++) {
      ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.12)';
      ctx.fillRect((i * 37) % 256, (i * 73) % 256, 2, 2);
    }
  } else if (kind === 'leather') {
    ctx.fillStyle = 'rgba(0,0,0,0.36)';
    for (let y = 6; y < 256; y += 8) {
      for (let x = (y % 16 === 0 ? 6 : 10); x < 256; x += 8) {
        ctx.beginPath();
        ctx.arc(x, y, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (kind === 'y2kgrid') {
    ctx.strokeStyle = weaveHex || '#00f0ff';
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = 1.5;
    for (let i = 0; i <= 256; i += 16) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 256);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(256, i);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const carGroup = new THREE.Group();
scene.add(carGroup);

let bodyMeshes = [];
let tireMeshes = [];
let interiorMeshes = [];
let rimMeshes = [];
let keptDetailMeshes = [];
let allMeshes = [];
let modelCenter = new THREE.Vector3(0, 0.55, 0);
let modelSize = new THREE.Vector3(4.2, 1.2, 2.0);

const glossPaintMat = new THREE.MeshPhysicalMaterial({
  color: new THREE.Color('#9c0e26'),
  metalness: 0.65,
  roughness: 0.05,
  clearcoat: 1.0,
  clearcoatRoughness: 0.02,
  envMapIntensity: 1.85
});

const blackTireMat = new THREE.MeshStandardMaterial({
  color: new THREE.Color('#090a0d'),
  roughness: 0.78,
  metalness: 0.12,
  envMapIntensity: 0.6
});

let selectedPaintName = 'Mirror Crimson';
let selectedFabricName = 'Alcantara';
let selectedTrimName = 'Charcoal';
let selectedWheelName = 'Cyber Cyan';
let fabricKind = 'alcantara';
let trimColor = '#16181d';
let wheelColor = '#00f0ff';
let accentOn = true;
let glowOn = true;
let specManuallyEdited = false;

function syncSpecSummary() {
  if (!specInput || specManuallyEdited) return;
  const wheelText = accentOn ? `${selectedWheelName} Wheels` : 'Stock Wheels';
  specInput.value = `${selectedPaintName} / ${selectedFabricName} (${selectedTrimName}) / ${wheelText}`;
}

if (specInput) {
  specInput.addEventListener('input', () => {
    specManuallyEdited = specInput.value.trim().length > 0;
  });
}

const cabinMat = new THREE.MeshStandardMaterial({
  map: makeFabricTexture(fabricKind, trimColor, '#00f0ff'),
  roughness: 0.78,
  metalness: 0.1
});

const wheelGlowMat = new THREE.MeshPhysicalMaterial({
  color: new THREE.Color(wheelColor),
  emissive: new THREE.Color(wheelColor),
  emissiveIntensity: 0.9,
  metalness: 0.88,
  roughness: 0.08,
  clearcoat: 1.0,
  envMapIntensity: 1.7
});

function applyWheelColorAndGlow() {
  wheelGlowMat.color.set(wheelColor);
  wheelGlowMat.emissive.set(wheelColor);
  wheelGlowMat.emissiveIntensity = glowOn ? 1.15 : 0.0;
  wheelGlowMat.needsUpdate = true;

  wheelGlowL.color.set(wheelColor);
  wheelGlowR.color.set(wheelColor);
  wheelGlowL.intensity = glowOn ? 4.5 : 0;
  wheelGlowR.intensity = glowOn ? 4.5 : 0;

  rimMeshes.forEach((m) => {
    if (accentOn) {
      m.material = wheelGlowMat;
    } else if (m.userData.origMat) {
      m.material = m.userData.origMat;
    }
  });
  syncSpecSummary();
}

function isTirePart(obj) {
  const n = (obj.name || '').toLowerCase();
  const mn = (obj.material?.name || '').toLowerCase();
  const label = `${n} ${mn}`;
  return label.includes('tire') || label.includes('tyre') || label.includes('rubber');
}

function isRimOrWheelPart(obj) {
  const n = (obj.name || '').toLowerCase();
  const mn = (obj.material?.name || '').toLowerCase();
  const label = `${n} ${mn}`;
  return label.includes('rim') || label.includes('wheel') || label.includes('spoke') || label.includes('alloy');
}

function isDarkOrNonBodyDetail(obj) {
  const n = (obj.name || '').toLowerCase();
  const mn = (obj.material?.name || '').toLowerCase();
  const label = `${n} ${mn}`;

  const detailKeywords = [
    'exhaust', 'muffler', 'pipe', 'tailpipe', 'diffuser', 'grille', 'grill',
    'splitter', 'lip', 'wing', 'spoiler', 'strut', 'mount', 'carbon', 'cf_',
    'trim', 'rubber', 'plastic', 'frame', 'underbody', 'chassis', 'bottom',
    'caliper', 'rotor', 'disc', 'badge', 'emblem', 'logo', 'mirror_arm',
    'vent', 'intake', 'mesh', 'black', 'dark', 'brake'
  ];

  if (detailKeywords.some((k) => label.includes(k))) {
    return true;
  }

  if (obj.material && obj.material.color) {
    const hsl = {};
    obj.material.color.getHSL(hsl);
    if (hsl.l < 0.14) {
      return true;
    }
  }

  return false;
}

function boostExistingGloss(mat) {
  if (!mat) return;
  if (typeof mat.roughness === 'number') {
    mat.roughness = Math.min(mat.roughness, 0.16);
  }
  if (typeof mat.envMapIntensity === 'number') {
    mat.envMapIntensity = Math.max(mat.envMapIntensity, 1.5);
  }
  if ('clearcoat' in mat) {
    mat.clearcoat = 1.0;
    mat.clearcoatRoughness = 0.03;
  }
}

function classifyParts(root) {
  bodyMeshes = [];
  tireMeshes = [];
  interiorMeshes = [];
  rimMeshes = [];
  keptDetailMeshes = [];
  allMeshes = [];

  root.traverse((obj) => {
    if (!obj.isMesh) return;
    obj.castShadow = true;
    obj.receiveShadow = true;
    obj.frustumCulled = false;
    allMeshes.push(obj);

    const n = (obj.name || '').toLowerCase();
    const mn = (obj.material?.name || '').toLowerCase();
    const label = `${n} ${mn}`;

    if (isTirePart(obj)) {
      tireMeshes.push(obj);
      obj.material = blackTireMat;
    } else if (isRimOrWheelPart(obj)) {
      rimMeshes.push(obj);
      obj.userData.origMat = obj.material;
      obj.material = accentOn ? wheelGlowMat : obj.material;
    } else if (
      label.includes('seat') || label.includes('interior') || label.includes('cabin') ||
      label.includes('dash') || label.includes('cloth') || label.includes('leather') ||
      label.includes('console')
    ) {
      interiorMeshes.push(obj);
      obj.material = cabinMat;
    } else if (
      label.includes('glass') || label.includes('window') || label.includes('light') ||
      label.includes('lamp') || label.includes('headlight') || label.includes('taillight')
    ) {
      keptDetailMeshes.push(obj);
      boostExistingGloss(obj.material);
    } else if (isDarkOrNonBodyDetail(obj)) {
      keptDetailMeshes.push(obj);
      if (obj.material && obj.material.color) {
        const hsl = {};
        obj.material.color.getHSL(hsl);
        if (hsl.l < 0.14) {
          obj.material.color.set('#0b0d11');
        }
      }
      boostExistingGloss(obj.material);
    } else {
      bodyMeshes.push(obj);
      obj.material = glossPaintMat;
    }
  });

  if (rimMeshes.length === 0) {
    allMeshes.forEach((m) => {
      if (tireMeshes.includes(m) || bodyMeshes.includes(m)) return;
      const box = new THREE.Box3().setFromObject(m);
      const sz = box.getSize(new THREE.Vector3());
      const c = box.getCenter(new THREE.Vector3());
      const looksLikeWheel = sz.y > 0.25 && sz.y < 1.1 && c.y < modelSize.y * 0.65 && Math.abs(c.z) > modelSize.z * 0.25;
      if (looksLikeWheel && !isDarkOrNonBodyDetail(m)) {
        rimMeshes.push(m);
        m.userData.origMat = m.material;
        if (accentOn) m.material = wheelGlowMat;
      }
    });
  }

  wheelGlowL.position.set(modelCenter.x + 1.1, 0.35, modelCenter.z + 1.2);
  wheelGlowR.position.set(modelCenter.x - 1.1, 0.35, modelCenter.z - 1.2);

  meshInfo.textContent = `${allMeshes.length} meshes • Paint: ${bodyMeshes.length} • Tires: ${tireMeshes.length} • Rims: ${rimMeshes.length}`;
}

function fitModel(obj) {
  obj.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(obj);
  const size = box.getSize(new THREE.Vector3());
  const maxDim = Math.max(size.x, size.y, size.z) || 1;
  const scale = 4.2 / maxDim;
  obj.scale.setScalar(scale);
  obj.updateMatrixWorld(true);

  const sBox = new THREE.Box3().setFromObject(obj);
  const center = sBox.getCenter(new THREE.Vector3());
  obj.position.set(-center.x, -sBox.min.y, -center.z);
  obj.updateMatrixWorld(true);

  const fBox = new THREE.Box3().setFromObject(obj);
  modelCenter = fBox.getCenter(new THREE.Vector3());
  modelSize = fBox.getSize(new THREE.Vector3());

  const sphere = fBox.getBoundingSphere(new THREE.Sphere());
  const dist = Math.max(sphere.radius * 2.35, 3.8);

  controls.target.set(modelCenter.x - 0.35, modelCenter.y + 0.1, modelCenter.z);
  camera.position.set(modelCenter.x + dist * 0.82, modelCenter.y + dist * 0.34, modelCenter.z + dist * 0.88);
  controls.minDistance = sphere.radius * 0.6;
  controls.maxDistance = sphere.radius * 6;
  controls.update();
}

async function resolveGlbUrl() {
  for (const branch of ['main', 'master']) {
    try {
      const r = await fetch(`https://api.github.com/repos/${MODEL_OWNER}/${MODEL_REPO}/git/trees/${branch}?recursive=1`);
      if (!r.ok) continue;
      const d = await r.json();
      const hit = (d.tree || []).find((x) => x.type === 'blob' && x.path.toLowerCase().endsWith('.glb'));
      if (hit) return `https://raw.githubusercontent.com/${MODEL_OWNER}/${MODEL_REPO}/${branch}/${hit.path}`;
    } catch (_) {}
  }
  return `https://raw.githubusercontent.com/${MODEL_OWNER}/${MODEL_REPO}/main/model.glb`;
}

async function loadRepoScreenshots() {
  const aboutSlot = document.getElementById('about-shot-slot');
  const streamEl = document.getElementById('repo-gallery-stream');
  const exts = ['.png', '.jpg', '.jpeg', '.webp', '.gif'];
  let urls = [];

  for (const branch of ['main', 'master']) {
    try {
      const r = await fetch(`https://api.github.com/repos/${SHOTS_OWNER}/${SHOTS_REPO}/git/trees/${branch}?recursive=1`);
      if (!r.ok) continue;
      const d = await r.json();
      urls = (d.tree || [])
        .filter((x) => x.type === 'blob' && exts.some((e) => x.path.toLowerCase().endsWith(e)))
        .map((x) => encodeURI(`https://raw.githubusercontent.com/${SHOTS_OWNER}/${SHOTS_REPO}/${branch}/${x.path}`));
      if (urls.length > 0) break;
    } catch (_) {}
  }

  if (urls.length === 0) return;

  aboutSlot.innerHTML = `<img src="${urls[0]}" alt="Mazda RX-7 FD3S studio capture" onerror="this.parentElement.style.display='none'" />`;

  const titles = [
    { h: 'SHARP REFLECTION & STANCE', p: 'Deep multi-coat reflections trace every contour of the FD3S bodylines under studio and dusk light.' },
    { h: 'TURBOCHARGED ROTARY CHARACTER', p: 'Engineered for crisp throttle response, balanced weight distribution, and unmistakable 2000s presence.' },
    { h: 'TAILORED CABIN & DRIVING FEEL', p: 'Every interior surface and control detail is dialed for focus during long night runs.' }
  ];

  const list = urls.length > 1 ? urls.slice(1) : urls;
  streamEl.innerHTML = list.map((src, i) => {
    const meta = titles[i % titles.length];
    return `
      <article class="editorial-row">
        <div class="row-media">
          <img src="${src}" alt="RX-7 capture ${i + 1}" onerror="this.closest('.editorial-row').style.display='none'" />
        </div>
        <div class="row-caption">
          <div class="idx">0${i + 1} // FIELD STUDY</div>
          <h3>${meta.h}</h3>
          <p>${meta.p}</p>
        </div>
      </article>
    `;
  }).join('');
}

async function initAll() {
  loaderProgress.style.width = '28%';
  const glbUrl = await resolveGlbUrl();
  loaderStatus.textContent = 'STREAMING 3D MODEL...';

  loadRepoScreenshots();
  syncSpecSummary();

  new GLTFLoader().load(
    glbUrl,
    (gltf) => {
      loaderProgress.style.width = '100%';
      carGroup.add(gltf.scene);
      fitModel(carGroup);
      classifyParts(carGroup);
      applyWheelColorAndGlow();
      setTimeout(() => loaderEl.classList.add('hidden'), 280);
    },
    (xhr) => {
      if (xhr.total > 0) {
        loaderProgress.style.width = `${Math.min(95, 28 + Math.round((xhr.loaded / xhr.total) * 67))}%`;
      }
    },
    () => {
      loaderStatus.textContent = '3D MODEL UNAVAILABLE — CHECK REPO & .GLB FILE';
      loaderProgress.style.background = '#ff2457';
    }
  );
}

initAll();

let camPosGoal = null;
let camTargetGoal = null;

controls.addEventListener('start', () => {
  camPosGoal = null;
  camTargetGoal = null;
});

function focusCamera(mode) {
  const r = Math.max(modelSize.x, modelSize.z) * 0.92 || 4.2;
  const c = modelCenter;
  const views = {
    hero: { pos: [c.x + r * 1.15, c.y + r * 0.36, c.z + r * 1.15], look: [c.x - 0.35, c.y + 0.1, c.z] },
    front: { pos: [c.x + r * 0.92, c.y + r * 0.24, c.z + r * 0.55], look: [c.x + modelSize.x * 0.18, c.y * 0.85, c.z] },
    cockpit: { pos: [c.x, c.y + modelSize.y * 0.5, c.z + modelSize.z * 0.45], look: [c.x + modelSize.x * 0.15, c.y + modelSize.y * 0.15, 0] },
    wheel: { pos: [c.x + r * 0.55, c.y * 0.55, c.z + r * 0.72], look: [c.x + modelSize.x * 0.22, c.y * 0.45, c.z * 0.35] },
    rear: { pos: [c.x - r * 1.1, c.y + r * 0.34, c.z - r * 0.85], look: [c.x - modelSize.x * 0.15, c.y, c.z] }
  };
  const v = views[mode] || views.hero;
  camPosGoal = new THREE.Vector3(...v.pos);
  camTargetGoal = new THREE.Vector3(...v.look);
}

document.querySelectorAll('.cam-btn').forEach((b) => {
  b.addEventListener('click', () => {
    document.querySelectorAll('.cam-btn').forEach((x) => x.classList.remove('active'));
    b.classList.add('active');
    controls.autoRotate = false;
    const spinBtn = document.getElementById('toggle-spin');
    spinBtn.classList.remove('active');
    spinBtn.textContent = 'Spin: OFF';
    focusCamera(b.dataset.cam);
  });
});

document.querySelectorAll('#paint-swatches .swatch').forEach((b) => {
  b.addEventListener('click', () => {
    document.querySelectorAll('#paint-swatches .swatch').forEach((x) => x.classList.remove('active'));
    b.classList.add('active');
    glossPaintMat.color.set(b.dataset.color);
    glossPaintMat.roughness = parseFloat(b.dataset.rough);
    glossPaintMat.metalness = parseFloat(b.dataset.metal);
    selectedPaintName = b.dataset.name;
    document.getElementById('paint-readout').textContent = selectedPaintName;
    syncSpecSummary();
  });
});

function updateCabin() {
  const weaveAccent = trimColor === '#0891b2' ? '#ff2457' : '#00f0ff';
  const nextTex = makeFabricTexture(fabricKind, trimColor, weaveAccent);
  if (cabinMat.map) cabinMat.map.dispose();
  cabinMat.map = nextTex;
  cabinMat.roughness = fabricKind === 'leather' ? 0.35 : 0.82;
  cabinMat.metalness = fabricKind === 'y2kgrid' ? 0.38 : 0.1;
  cabinMat.needsUpdate = true;
  syncSpecSummary();
}

document.querySelectorAll('#fabric-pills .pill').forEach((b) => {
  b.addEventListener('click', () => {
    document.querySelectorAll('#fabric-pills .pill').forEach((x) => x.classList.remove('active'));
    b.classList.add('active');
    fabricKind = b.dataset.fabric;
    selectedFabricName = b.dataset.fname;
    updateCabin();
  });
});

document.querySelectorAll('#trim-swatches .swatch').forEach((b) => {
  b.addEventListener('click', () => {
    document.querySelectorAll('#trim-swatches .swatch').forEach((x) => x.classList.remove('active'));
    b.classList.add('active');
    trimColor = b.dataset.trim;
    selectedTrimName = b.dataset.tname;
    updateCabin();
  });
});

document.querySelectorAll('#wheel-color-swatches .swatch').forEach((b) => {
  b.addEventListener('click', () => {
    document.querySelectorAll('#wheel-color-swatches .swatch').forEach((x) => x.classList.remove('active'));
    b.classList.add('active');
    wheelColor = b.dataset.wcolor;
    selectedWheelName = b.dataset.wname;
    accentOn = true;
    document.getElementById('toggle-accent').classList.add('active');
    document.getElementById('toggle-accent').textContent = 'Wheel Accent: ON';
    applyWheelColorAndGlow();
  });
});

const accentBtn = document.getElementById('toggle-accent');
accentBtn.addEventListener('click', () => {
  accentOn = !accentOn;
  accentBtn.classList.toggle('active', accentOn);
  accentBtn.textContent = `Wheel Accent: ${accentOn ? 'ON' : 'OFF'}`;
  applyWheelColorAndGlow();
});

const glowBtn = document.getElementById('toggle-glow');
glowBtn.addEventListener('click', () => {
  glowOn = !glowOn;
  glowBtn.classList.toggle('active', glowOn);
  glowBtn.textContent = `Wheel Glow: ${glowOn ? 'ON' : 'OFF'}`;
  applyWheelColorAndGlow();
});

const wireBtn = document.getElementById('toggle-wire');
wireBtn.addEventListener('click', () => {
  const next = !glossPaintMat.wireframe;
  wireBtn.classList.toggle('active', next);
  glossPaintMat.wireframe = next;
  cabinMat.wireframe = next;
  wheelGlowMat.wireframe = next;
});

const spinBtn = document.getElementById('toggle-spin');
spinBtn.addEventListener('click', () => {
  controls.autoRotate = !controls.autoRotate;
  spinBtn.classList.toggle('active', controls.autoRotate);
  spinBtn.textContent = `Spin: ${controls.autoRotate ? 'ON' : 'OFF'}`;
});

document.getElementById('collapse-drawer').addEventListener('click', () => {
  document.querySelector('.config-drawer').classList.toggle('collapsed');
});

document.getElementById('log-meshes').addEventListener('click', () => {
  const names = allMeshes.map((m) => `${m.name || '(unnamed)'} [mat:${m.material?.name || '-'}]`);
  console.log('RX-7 Meshes:', names);
  meshInfo.textContent = `Logged ${names.length} mesh names to browser console.`;
});

document.getElementById('inquiry-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const n = document.getElementById('client-name').value.trim();
  const spec = (specInput && specInput.value.trim()) || selectedPaintName;
  document.getElementById('inquiry-feedback').textContent =
    `Inquiry prepared for ${n} — Spec: "${spec}". Build dossier ready for review.`;
  e.target.reset();
  specManuallyEdited = false;
  syncSpecSummary();
});

const navItems = document.querySelectorAll('.nav-links a[data-section]');
const sectionEls = ['studio', 'about', 'gallery', 'commission'].map((id) => document.getElementById(id)).filter(Boolean);

window.addEventListener('scroll', () => {
  const y = window.scrollY + window.innerHeight * 0.35;
  let currentId = 'studio';
  sectionEls.forEach((sec) => {
    if (y >= sec.offsetTop) currentId = sec.id;
  });
  navItems.forEach((link) => {
    link.classList.toggle('active', link.dataset.section === currentId);
  });
}, { passive: true });

function renderLoop() {
  requestAnimationFrame(renderLoop);
  if (camPosGoal && camTargetGoal) {
    camera.position.lerp(camPosGoal, 0.065);
    controls.target.lerp(camTargetGoal, 0.065);
    if (camera.position.distanceTo(camPosGoal) < 0.03 && controls.target.distanceTo(camTargetGoal) < 0.03) {
      camPosGoal = null;
      camTargetGoal = null;
    }
  }
  controls.update();
  renderer.render(scene, camera);
}
renderLoop();

// Yükleme ekranının hiçbir koşulda sonsuza kadar takılı kalmaması için güvenlik kilidi
setTimeout(() => {
  if (loaderEl && !loaderEl.classList.contains('hidden')) {
    loaderProgress.style.width = '100%';
    loaderStatus.textContent = 'SHOWROOM READY';
    loaderEl.classList.add('hidden');
  }
}, 3500);
