import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { BadgeCheck } from 'lucide-react';

const CATEGORIES = [
  { label: 'SF10', title: 'Learner Permanent Record', accent: '#1d1fc3' },
  { label: 'GRADES', title: 'Quarterly Class Record', accent: '#393dd6' },
  { label: 'ELIGIBILITY', title: 'Teacher Credential', accent: '#0f766e' },
  { label: 'ENROLLMENT', title: 'School Year Roster', accent: '#1d1fc3' },
  { label: 'PROFILE', title: 'Learner Information', accent: '#b7791f' },
  { label: 'CERTIFICATE', title: 'Completion & Honors', accent: '#393dd6' },
];

const CARD_COUNT = 14;
const RADIUS = 2.75;
const CARD_W = 1.42;
const CARD_H = 1.96;
const FLOOR_Y = -CARD_H / 2 - 0.04;
const FONT = '"Plus Jakarta Sans", "Segoe UI", sans-serif';

// A turning ring of school-record cards standing on a glossy floor: the
// archive the portal manages. It assembles on load, can be dragged, and
// reacts to the sign-in form through `pulse` (keystrokes) and `status`
// ('idle' | 'submitting' | 'error' | 'success').
export default function RecordCarouselScene({ className = '', pulse = 0, status = 'idle' }) {
  const mountRef = useRef(null);
  const tagRef = useRef(null);
  const tagLabelRef = useRef(null);
  const tagTitleRef = useRef(null);
  const liveRef = useRef({ pulse, status });
  liveRef.current = { pulse, status };

  useEffect(() => {
    const mount = mountRef.current;
    const tag = tagRef.current;
    if (!mount || !tag) return undefined;

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    } catch {
      return undefined;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    scene.environmentIntensity = 0.85;

    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
    const lookAt = new THREE.Vector3(0, -0.75, 0);
    camera.position.set(0, 1.25, 8.6);

    const key = new THREE.DirectionalLight(0xffffff, 1.2);
    key.position.set(3, 6, 7);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0x8f95ff, 1.6);
    rim.position.set(-6, 3, -6);
    scene.add(rim);

    // ---- shared geometry ----
    const shape = roundedRect(CARD_W, CARD_H, 0.1);
    const DEPTH = 0.016;
    const BEVEL = 0.007;
    const bodyGeo = new THREE.ExtrudeGeometry(shape, {
      depth: DEPTH,
      bevelEnabled: true,
      bevelThickness: BEVEL,
      bevelSize: BEVEL,
      bevelSegments: 3,
      curveSegments: 12,
    });
    bodyGeo.translate(0, 0, -DEPTH / 2);
    const faceGeo = new THREE.ShapeGeometry(shape, 12);
    remapUVs(faceGeo, CARD_W, CARD_H);
    faceGeo.translate(0, 0, DEPTH / 2 + BEVEL + 0.0008);

    const anisotropy = renderer.capabilities.getMaxAnisotropy();
    const canvases = CATEGORIES.map((cat, i) => drawCard(document.createElement('canvas'), cat, i));
    const textures = canvases.map((cv) => {
      const tx = new THREE.CanvasTexture(cv);
      tx.colorSpace = THREE.SRGBColorSpace;
      tx.anisotropy = anisotropy;
      return tx;
    });
    // redraw once the brand font is ready so card text matches the UI
    document.fonts?.load(`700 46px ${FONT}`).then(() => {
      canvases.forEach((cv, i) => drawCard(cv, CATEGORIES[i], i));
      textures.forEach((tx) => { tx.needsUpdate = true; });
    }).catch(() => {});

    const capMat = new THREE.MeshPhysicalMaterial({ color: 0xdfe3f5, roughness: 0.55, clearcoat: 0.3 });
    const sideMat = new THREE.MeshPhysicalMaterial({ color: 0xf3f4fb, roughness: 0.35, clearcoat: 0.6 });
    const reflBodyMat = fadeBelowFloor(new THREE.MeshBasicMaterial({ color: 0x9aa1e8 }));
    const disposables = [bodyGeo, faceGeo, capMat, sideMat, reflBodyMat, envTex, pmrem, ...textures];

    const ring = new THREE.Group();
    scene.add(ring);
    const mirror = new THREE.Group();
    mirror.scale.y = -1;
    mirror.position.y = FLOOR_Y * 2;
    scene.add(mirror);

    const cards = [];
    const faceMeshes = [];
    for (let i = 0; i < CARD_COUNT; i += 1) {
      const angle = (i / CARD_COUNT) * Math.PI * 2;
      const catIndex = i % CATEGORIES.length;

      const faceMat = new THREE.MeshPhysicalMaterial({
        map: textures[catIndex],
        emissive: 0xffffff,
        emissiveMap: textures[catIndex],
        emissiveIntensity: 0,
        roughness: 0.42,
        clearcoat: 0.55,
        clearcoatRoughness: 0.25,
      });
      const reflFaceMat = fadeBelowFloor(new THREE.MeshBasicMaterial({ map: textures[catIndex], color: 0xb4b9f0 }));
      disposables.push(faceMat, reflFaceMat);

      const pivot = new THREE.Group();
      const card = new THREE.Group();
      card.add(new THREE.Mesh(bodyGeo, [capMat, sideMat]));
      const face = new THREE.Mesh(faceGeo, faceMat);
      face.userData.index = i;
      card.add(face);
      pivot.add(card);
      ring.add(pivot);
      faceMeshes.push(face);

      const rPivot = new THREE.Group();
      const rCard = new THREE.Group();
      rCard.add(new THREE.Mesh(bodyGeo, reflBodyMat));
      rCard.add(new THREE.Mesh(faceGeo, reflFaceMat));
      rPivot.add(rCard);
      mirror.add(rPivot);

      cards.push({
        pivot,
        card,
        rPivot,
        rCard,
        faceMat,
        catIndex,
        angle,
        home: new THREE.Vector3(Math.sin(angle) * RADIUS, 0, Math.cos(angle) * RADIUS),
        scatter: new THREE.Vector3((Math.random() - 0.5) * 14, (Math.random() - 0.3) * 7, (Math.random() - 0.5) * 6 - 3),
        scatterRot: new THREE.Euler((Math.random() - 0.5) * 2.4, angle + (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 1.6),
        phase: i * 0.7,
        delay: i * 0.06,
        hover: 0,
      });
    }

    // ---- floor: soft halo + fine ring line ----
    const haloTex = radialTexture([[0, 'rgba(150,158,255,0.5)'], [0.4, 'rgba(90,100,240,0.16)'], [1, 'rgba(60,70,220,0)']]);
    const haloGeo = new THREE.PlaneGeometry(10, 10);
    const haloMat = new THREE.MeshBasicMaterial({ map: haloTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    const halo = new THREE.Mesh(haloGeo, haloMat);
    halo.rotation.x = -Math.PI / 2;
    halo.position.y = FLOOR_Y - 0.01;
    scene.add(halo);

    const ringLineGeo = new THREE.RingGeometry(RADIUS + 0.45, RADIUS + 0.465, 160);
    const ringLineMat = new THREE.MeshBasicMaterial({ color: 0xaab0ff, transparent: true, opacity: 0.3, depthWrite: false });
    const ringLine = new THREE.Mesh(ringLineGeo, ringLineMat);
    ringLine.rotation.x = -Math.PI / 2;
    ringLine.position.y = FLOOR_Y;
    scene.add(ringLine);

    // ---- drifting motes ----
    const MOTES = 110;
    const motePos = new Float32Array(MOTES * 3);
    for (let i = 0; i < MOTES; i += 1) {
      motePos[i * 3] = (Math.random() - 0.5) * 13;
      motePos[i * 3 + 1] = Math.random() * 5 - 1.2;
      motePos[i * 3 + 2] = (Math.random() - 0.5) * 9 - 1;
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
    const moteMat = new THREE.PointsMaterial({ color: 0xd2d5ff, size: 0.03, transparent: true, opacity: 0.6, depthWrite: false });
    const motes = new THREE.Points(moteGeo, moteMat);
    scene.add(motes);
    disposables.push(haloTex, haloGeo, haloMat, ringLineGeo, ringLineMat, moteGeo, moteMat);

    // ---- input: parallax, drag-to-spin, hover ----
    const ptr = { x: 0, y: 0, inside: false };
    const eased = { x: 0, y: 0 };
    const ndc = new THREE.Vector2(9, 9);
    const raycaster = new THREE.Raycaster();
    let dragging = false;
    let lastDragX = 0;
    let lastDragT = 0;
    let dragVel = 0;
    let spin = 0;

    const onMove = (e) => {
      const rect = mount.getBoundingClientRect();
      ptr.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      ptr.y = ((e.clientY - rect.top) / rect.height) * 2 - 1;
      ptr.inside = Math.abs(ptr.x) <= 1 && Math.abs(ptr.y) <= 1;
      ndc.set(ptr.x, -ptr.y);
      if (dragging) {
        const now = performance.now();
        const d = (e.clientX - lastDragX) * 0.006;
        spin += d;
        const dtMs = Math.max(8, now - lastDragT);
        dragVel = THREE.MathUtils.clamp((d / dtMs) * 1000, -6, 6);
        lastDragX = e.clientX;
        lastDragT = now;
      }
    };
    const onDown = (e) => {
      dragging = true;
      dragVel = 0;
      lastDragX = e.clientX;
      lastDragT = performance.now();
      mount.setPointerCapture?.(e.pointerId);
      mount.classList.add('is-dragging');
    };
    const onUp = () => {
      dragging = false;
      mount.classList.remove('is-dragging');
    };
    window.addEventListener('pointermove', onMove);
    mount.addEventListener('pointerdown', onDown);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);

    function resize() {
      const { clientWidth, clientHeight } = mount;
      if (!clientWidth || !clientHeight) return;
      camera.aspect = clientWidth / clientHeight;
      camera.position.z = camera.aspect < 1.25 ? 8.6 + (1.25 - camera.aspect) * 6 : 8.6;
      camera.updateProjectionMatrix();
      renderer.setSize(clientWidth, clientHeight, false);
    }
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(mount);

    let visible = true;
    const io = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; });
    io.observe(mount);

    // ---- animation state ----
    const clock = new THREE.Clock();
    let t = 0;
    let boost = 0;
    let pull = 0;
    let success = 0;
    let errorGlow = 0;
    let lastPulse = liveRef.current.pulse;
    let lastStatus = liveRef.current.status;
    let frontIndex = -1;
    let tagOpacity = 0;
    let swapT = 1;
    let sceneFade = 0;
    const wrap = mount.parentElement;
    const haloBase = new THREE.Color(0xffffff);
    const errorColor = new THREE.Color(0xff5a6e);
    const ringBase = new THREE.Color(0xaab0ff);
    const tagWorld = new THREE.Vector3();
    const tagScreen = { x: 0, y: 0, ready: false };
    const easeOut = (x) => 1 - (1 - x) ** 3;
    let raf;

    function frame() {
      raf = requestAnimationFrame(frame);
      const rawDt = clock.getDelta();
      const dt = Math.min(rawDt, 0.05);
      if (!visible) return;
      if (!reduceMotion) t += dt;

      const live = liveRef.current;
      if (live.pulse !== lastPulse) {
        boost = Math.min(boost + 0.55, 2.2);
        lastPulse = live.pulse;
      }
      if (live.status !== lastStatus) {
        if (live.status === 'error') errorGlow = 1;
        lastStatus = live.status;
      }
      const submitting = live.status === 'submitting';
      const succeeded = live.status === 'success';
      const k = (rate) => 1 - Math.exp(-dt * rate);

      boost *= Math.exp(-dt * 2.4);
      errorGlow *= Math.exp(-dt * 1.4);
      pull += ((submitting ? 1 : 0) - pull) * k(4);
      success += ((succeeded ? 1 : 0) - success) * k(succeeded ? 3.2 : 6);

      if (!dragging) {
        dragVel *= Math.exp(-dt * 2.2);
        const auto = reduceMotion ? 0 : 0.14 + boost + pull * 1.3;
        spin += (auto * (1 - success) + dragVel) * dt;
      }

      eased.x += (ptr.x - eased.x) * k(3);
      eased.y += (ptr.y - eased.y) * k(3);
      ring.rotation.y = spin + eased.x * 0.25;
      ring.rotation.x = 0;
      mirror.rotation.y = ring.rotation.y;

      // hover detection (skip while dragging)
      let hovered = -1;
      if (ptr.inside && !dragging) {
        raycaster.setFromCamera(ndc, camera);
        const hit = raycaster.intersectObjects(faceMeshes, false)[0];
        if (hit) hovered = hit.object.userData.index;
      }
      mount.classList.toggle('is-hovering', hovered >= 0);

      const introT = reduceMotion ? 10 : clock.elapsedTime;
      let bestFacing = -1;
      let best = 0;
      cards.forEach((c, i) => {
        const p = easeOut(THREE.MathUtils.clamp((introT - 0.15 - c.delay) / 1.5, 0, 1));
        c.pivot.position.lerpVectors(c.scatter, c.home, p);
        c.pivot.rotation.set(
          c.scatterRot.x * (1 - p),
          c.scatterRot.y + (c.angle - c.scatterRot.y) * p,
          c.scatterRot.z * (1 - p),
        );

        const cosA = Math.cos(c.angle + ring.rotation.y);
        if (cosA > bestFacing) {
          bestFacing = cosA;
          best = i;
        }
        const facing = Math.max(0, cosA) ** 10 * p;
        c.hover += ((hovered === i ? 1 : 0) - c.hover) * k(8);

        const lift = facing * (0.3 + pull * 0.85 + success * 2.6) + c.hover * 0.35 * Math.max(0.3, cosA);
        const rise = facing * (0.1 + pull * 0.12 + success * 0.25) + c.hover * 0.12;
        c.card.position.set(0, Math.sin(t * 0.8 + c.phase) * 0.035 * p + rise, lift);
        const s = 1 + facing * (0.06 + pull * 0.07 + success * 0.22) + c.hover * 0.05;
        c.card.scale.set(s, s, 1);
        c.faceMat.emissiveIntensity = facing * (0.1 + pull * 0.18 + success * 0.35) + c.hover * 0.12;

        c.rPivot.position.copy(c.pivot.position);
        c.rPivot.rotation.copy(c.pivot.rotation);
        c.rCard.position.copy(c.card.position);
        c.rCard.scale.copy(c.card.scale);
      });

      haloMat.color.copy(haloBase).lerp(errorColor, errorGlow);
      ringLineMat.color.copy(ringBase).lerp(errorColor, errorGlow);
      ringLineMat.opacity = 0.3 + errorGlow * 0.45 + pull * 0.3 + success * 0.4;

      motes.rotation.y = t * 0.02 + spin * 0.04;
      motes.position.y = Math.sin(t * 0.2) * 0.1;

      camera.position.x = eased.x * 0.35;
      camera.position.y = 1.25 - eased.y * 0.15;
      camera.lookAt(lookAt);
      renderer.render(scene, camera);

      // ---- nameplate under the front card ----
      const introDone = introT > 1.9;
      if (best !== frontIndex) {
        frontIndex = best;
        const cat = CATEGORIES[cards[best].catIndex];
        tagLabelRef.current.textContent = cat.label;
        tagTitleRef.current.textContent = cat.title;
        swapT = 0;
      }
      swapT = Math.min(1, swapT + rawDt / 0.4);
      const swapE = easeOut(swapT);
      const swapStyle = `translateY(${((1 - swapE) * 5).toFixed(2)}px)`;
      [tagLabelRef.current, tagTitleRef.current].forEach((el) => {
        el.style.opacity = swapE.toFixed(3);
        el.style.transform = swapStyle;
      });
      const front = cards[best];
      tagWorld.set(0, FLOOR_Y - 0.32, front.card.position.z);
      front.pivot.localToWorld(tagWorld);
      tagWorld.project(camera);
      const sx = (tagWorld.x * 0.5 + 0.5) * mount.clientWidth;
      const sy = (-tagWorld.y * 0.5 + 0.5) * mount.clientHeight;
      if (!tagScreen.ready) {
        tagScreen.x = sx;
        tagScreen.y = sy;
        tagScreen.ready = true;
      }
      const kr = (rate) => 1 - Math.exp(-rawDt * rate);
      tagScreen.x += (sx - tagScreen.x) * kr(10);
      tagScreen.y += (sy - tagScreen.y) * kr(10);
      tag.style.transform = `translate3d(${tagScreen.x.toFixed(1)}px, ${tagScreen.y.toFixed(1)}px, 0) translate(-50%, 0)`;
      tagOpacity += ((introDone && !dragging ? 1 - success : 0) - tagOpacity) * kr(6);
      tag.style.opacity = tagOpacity.toFixed(3);

      if (sceneFade < 1 && wrap) {
        sceneFade = Math.min(1, sceneFade + rawDt / 1.0);
        wrap.style.opacity = sceneFade.toFixed(3);
      }
    }
    frame();

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      window.removeEventListener('pointermove', onMove);
      mount.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
      if (renderer.domElement.parentNode === mount) mount.removeChild(renderer.domElement);
    };
  }, []);

  return (
    <div className={`lx-scene ${className}`}>
      <div ref={mountRef} className="lx-scene-gl" aria-hidden="true" />
      <div ref={tagRef} className="lx-tag" aria-hidden="true">
        <span ref={tagLabelRef} className="lx-tag-label">SF10</span>
        <span ref={tagTitleRef} className="lx-tag-title">Learner Permanent Record</span>
        <span className="lx-tag-ok">
          <BadgeCheck className="h-3.5 w-3.5" />
          On file
        </span>
      </div>
    </div>
  );
}

// Reflection materials fade out with distance below the floor line.
function fadeBelowFloor(mat) {
  mat.transparent = true;
  mat.depthWrite = false;
  mat.side = THREE.DoubleSide;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uFloor = { value: FLOOR_Y };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vWorldY;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWorldY = (modelMatrix * vec4(transformed, 1.0)).y;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vWorldY;\nuniform float uFloor;')
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a *= smoothstep(uFloor - 1.1, uFloor, vWorldY) * 0.28;');
  };
  return mat;
}

function roundedRect(w, h, r) {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

function remapUVs(geo, w, h) {
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i += 1) {
    uv.setXY(i, (pos.getX(i) + w / 2) / w, (pos.getY(i) + h / 2) / h);
  }
  uv.needsUpdate = true;
}

// One record-card face at 2x for crisp text: header band, title, photo
// slot, labelled fields, a grade table and a footer barcode.
function drawCard(canvas, cat, seed) {
  const W = 1024;
  const H = 1414;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);

  const band = ctx.createLinearGradient(0, 0, W, 210);
  band.addColorStop(0, cat.accent);
  band.addColorStop(1, shade(cat.accent, -0.3));
  ctx.fillStyle = band;
  ctx.fillRect(0, 0, W, 220);

  ctx.font = `700 30px ${FONT}`;
  const chipW = ctx.measureText(cat.label).width + 48;
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  roundRectPath(ctx, 72, 62, chipW, 54, 27);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillText(cat.label, 96, 100);

  ctx.fillStyle = 'rgba(255,255,255,0.72)';
  ctx.font = `600 28px ${FONT}`;
  ctx.textAlign = 'right';
  ctx.fillText(`No. ${String(seed + 1).padStart(4, '0')}`, W - 72, 99);
  ctx.textAlign = 'left';

  ctx.fillStyle = '#ffffff';
  ctx.font = `700 48px ${FONT}`;
  ctx.fillText(cat.title, 72, 180);

  ctx.fillStyle = '#eef0fb';
  roundRectPath(ctx, 72, 280, 220, 260, 22);
  ctx.fill();
  ctx.fillStyle = '#c6c9ff';
  ctx.beginPath();
  ctx.arc(182, 375, 48, 0, Math.PI * 2);
  ctx.fill();
  roundRectPath(ctx, 112, 440, 140, 80, 40);
  ctx.fill();

  [0.8, 0.6, 0.7, 0.5].forEach((len, i) => {
    const y = 296 + i * 64;
    ctx.fillStyle = '#a3a8c0';
    roundRectPath(ctx, 336, y, 120, 14, 7);
    ctx.fill();
    ctx.fillStyle = '#2b2f4a';
    roundRectPath(ctx, 336, y + 26, (W - 336 - 72) * len, 20, 10);
    ctx.fill();
  });

  const tableY = 610;
  ctx.fillStyle = '#f5f6fc';
  roundRectPath(ctx, 72, tableY, W - 144, 560, 24);
  ctx.fill();
  ctx.strokeStyle = '#e2e5f3';
  ctx.lineWidth = 3;
  for (let r = 1; r < 7; r += 1) {
    const y = tableY + r * 80;
    ctx.beginPath();
    ctx.moveTo(104, y);
    ctx.lineTo(W - 104, y);
    ctx.stroke();
  }
  for (let r = 0; r < 7; r += 1) {
    const y = tableY + 30 + r * 80;
    ctx.fillStyle = r === 0 ? '#7b81a3' : '#3a3f5c';
    roundRectPath(ctx, 108, y, 260 - ((r * 37 + seed * 13) % 90), 16, 8);
    ctx.fill();
    for (let c = 0; c < 4; c += 1) {
      ctx.fillStyle = r === 0 ? '#7b81a3' : c === 3 ? cat.accent : '#3a3f5c';
      roundRectPath(ctx, 500 + c * 110, y, 58, 16, 8);
      ctx.fill();
    }
  }

  ctx.fillStyle = '#9aa0b8';
  ctx.font = `600 26px ${FONT}`;
  ctx.fillText('Regional Science High School · Region II', 72, H - 92);
  ctx.fillStyle = '#2b2f4a';
  for (let i = 0; i < 26; i += 1) {
    const bw = (i * 7 + seed) % 3 === 0 ? 8 : 4;
    ctx.fillRect(W - 308 + i * 9, H - 130, bw, 56);
  }
  return canvas;
}

function radialTexture(stops) {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  stops.forEach(([at, color]) => grad.addColorStop(at, color));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(canvas);
}

function shade(hex, amount) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v) => Math.max(0, Math.min(255, Math.round(v + v * amount)));
  return `#${((f(n >> 16) << 16) | (f((n >> 8) & 0xff) << 8) | f(n & 0xff)).toString(16).padStart(6, '0')}`;
}

function roundRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
