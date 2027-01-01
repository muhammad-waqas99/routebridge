import { batchParts } from './batch-parts'
import { buildStation } from './station'
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export interface VanRenderState {
  /** Linear speed along road in px/sec */
  velocity: number;
  /** Target heading in radians (0 = straight down +Y in screen space, + = right, - = left) */
  heading: number;
  /** Whether the van is currently parked at a card stop */
  parked: boolean;
  /** Which side of the road the active card sits on ('left' | 'right' | 'center') */
  cardSide: 'left' | 'right' | 'center';
  /** Whether the sliding passenger door should open (e.g. boarding stop / approved) */
  doorOpen: boolean;
  /** Opening scroll transition progress (0 = centered 360° showcase with 3D roads/stops, 1 = driving on route) */
  introProgress?: number;
  viewAngle?: number;
  closeView?: boolean;
  rotate?: boolean;
}

export interface RealisticVanController {
  updateState: (next: VanRenderState) => void;
  render: (now: number) => boolean;
  dispose: () => void;
}

function detectSoftwareWebGL(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function makeCanvasTexture(
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D) => void,
  srgb = true,
  maxAnisotropy = 4
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (ctx) draw(ctx);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

function drawRouteBridgeLogoMark(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  bgFill: string,
  archStroke: string
) {
  const r = size * 0.2;
  ctx.fillStyle = bgFill;
  ctx.beginPath();
  ctx.roundRect(x, y, size, size, r);
  ctx.fill();

  ctx.strokeStyle = archStroke;
  ctx.lineWidth = Math.max(2, size * 0.105);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x + size * 0.22, y + size * 0.68);
  ctx.bezierCurveTo(
    x + size * 0.34,
    y + size * 0.28,
    x + size * 0.66,
    y + size * 0.28,
    x + size * 0.78,
    y + size * 0.68
  );
  ctx.stroke();

  ctx.fillStyle = archStroke;
  const dotR = size * 0.088;
  ctx.beginPath();
  ctx.arc(x + size * 0.22, y + size * 0.68, dotR, 0, Math.PI * 2);
  ctx.arc(x + size * 0.78, y + size * 0.68, dotR, 0, Math.PI * 2);
  ctx.fill();
}

function shortestAngleDiff(from: number, to: number): number {
  const twoPi = Math.PI * 2;
  let diff = ((to - from) % twoPi + twoPi) % twoPi;
  if (diff > Math.PI) diff -= twoPi;
  return diff;
}

/**
 * Creates a detailed high-roof RouteBridge shuttle van inside a showcase stage
 * featuring:
 * - Rich deep shuttle-yellow PBR paint & dark graphite trim
 * - Sculpted curved panoramic windshield with frit border, wipers & illuminated cab interior
 * - Multi-element LED projector headlights, C-shaped golden DRLs, fog lights & vertical taillights
 * - Prominent 3D taxi-style RouteBridge roof topper sign + roof wordmark
 * - Initial 360-degree showcase rotation flanked by left/right 3D roads and 3D bus stops
 *   that smoothly retract/clear away on scroll as the van drives onto the route.
 */
export function mountRealisticVan(
  host: HTMLElement,
  reducedMotion: boolean,
  onReady?: () => void
): RealisticVanController | null {
  const isSoftwareGl = detectSoftwareWebGL();
  const isLowPower = window.innerWidth <= 639;
  const renderShadows = !isSoftwareGl && !isLowPower;
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl && !isLowPower,
      alpha: true,
      preserveDrawingBuffer: false,
      powerPreference: isLowPower ? 'low-power' : 'high-performance',
    });
  } catch {
    return null;
  }

  const initW = host.clientWidth || 300;
  const initH = host.clientHeight || 320;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.8;
  function resizeBuffer(width: number, height: number) {
    const ratio = Math.min(window.devicePixelRatio || 1, 1.4, (isSoftwareGl ? 740 : 960) / width);
    renderer.setDrawingBufferSize(width, height, Math.max(ratio, 1 / width, 1 / height));
  }
  resizeBuffer(initW, initH);
  renderer.shadowMap.enabled = renderShadows;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  renderer.domElement.style.display = 'block';

  host.insertBefore(renderer.domElement, host.firstChild);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(25, initW / initH, 0.1, 80);

  // Studio environment reflections
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const envRT = pmrem.fromScene(room, 0.04);
  room.dispose();
  scene.environment = envRT.texture;
  pmrem.dispose();

  const hemi = new THREE.HemisphereLight(0xf3f1ea, 0x20221e, 0.45);
  scene.add(hemi);

  const keyLight = new THREE.DirectionalLight(0xfff4da, 0.94);
  keyLight.position.set(6, 11, 7);
  if (renderShadows) {
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(512, 512);
    keyLight.shadow.camera.left = -6.5;
    keyLight.shadow.camera.right = 6.5;
    keyLight.shadow.camera.top = 6.5;
    keyLight.shadow.camera.bottom = -6.5;
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 28;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
  }
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0xb2dcff, 1.65);
  rimLight.position.set(-7, 6, -6);
  scene.add(rimLight);

  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  const trackDisposables: Array<{ dispose: () => void }> = [];

  // Ground contact shadow directly beneath the van
  const contactShadowTex = makeCanvasTexture(
    256,
    256,
    (ctx) => {
      ctx.clearRect(0, 0, 256, 256);
      ctx.fillStyle = 'rgba(0,0,0,0.24)';
      ctx.beginPath();
      ctx.ellipse(128, 128, 120, 120, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,0.4)';
      ctx.beginPath();
      ctx.ellipse(128, 128, 92, 92, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,0.52)';
      ctx.beginPath();
      ctx.ellipse(128, 128, 62, 62, 0, 0, Math.PI * 2);
      ctx.fill();
    },
    true,
    maxAniso
  );
  trackDisposables.push(contactShadowTex);

  const contactShadowMat = new THREE.MeshBasicMaterial({
    map: contactShadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.94,
  });
  trackDisposables.push(contactShadowMat);

  const contactShadow = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 6.25), contactShadowMat);
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.006;
  trackDisposables.push(contactShadow.geometry);
  scene.add(contactShadow);

  let shadowFloor: THREE.Mesh | null = null;
  if (renderShadows) {
    const sfMat = new THREE.ShadowMaterial({ opacity: 0.44 });
    const sfGeo = new THREE.PlaneGeometry(18, 18);
    trackDisposables.push(sfMat, sfGeo);
    shadowFloor = new THREE.Mesh(sfGeo, sfMat);
    shadowFloor.rotation.x = -Math.PI / 2;
    shadowFloor.position.y = 0.003;
    shadowFloor.receiveShadow = true;
    scene.add(shadowFloor);
  }

  // ---------- PBR Automotive Materials (Rich #F4C542 Shuttle Yellow + Dark Graphite) ----------
  const paintYellow = new THREE.MeshPhysicalMaterial({
    color: 0xff9906,
    emissive: 0x3b2904,
    emissiveIntensity: 0.14,
    roughness: 0.28,
    metalness: 0.12,
    clearcoat: 0.88,
    clearcoatRoughness: 0.14,
    envMapIntensity: 0.58,
  });

  const paintYellowAccent = new THREE.MeshPhysicalMaterial({
    color: 0xdca51e,
    emissive: 0x2e1f02,
    emissiveIntensity: 0.1,
    roughness: 0.34,
    metalness: 0.14,
    clearcoat: 0.78,
    clearcoatRoughness: 0.18,
    envMapIntensity: 0.54,
  });

  const graphiteTrimMat = new THREE.MeshPhysicalMaterial({
    color: 0x181a1d,
    roughness: 0.42,
    metalness: 0.36,
    clearcoat: 0.72,
    clearcoatRoughness: 0.22,
    envMapIntensity: 0.8,
  });

  const claddingDark = new THREE.MeshStandardMaterial({
    color: 0x111214,
    roughness: 0.84,
    metalness: 0.1,
  });

  const chassisUnder = new THREE.MeshStandardMaterial({
    color: 0x070809,
    roughness: 0.94,
    metalness: 0.12,
  });

  const chromeTrim = new THREE.MeshStandardMaterial({
    color: 0xe6e8ec,
    roughness: 0.12,
    metalness: 0.95,
    envMapIntensity: 1.25,
  });

  const alloyMat = new THREE.MeshStandardMaterial({
    color: 0xd9dde2,
    roughness: 0.22,
    metalness: 0.88,
  });

  const tireBumpTex = makeCanvasTexture(
    256,
    64,
    (ctx) => {
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, 256, 64);
      ctx.fillStyle = '#202020';
      for (let x = 0; x < 256; x += 16) {
        ctx.fillRect(x, 6, 7, 22);
        ctx.fillRect(x + 8, 36, 7, 22);
      }
    },
    false,
    maxAniso
  );
  tireBumpTex.wrapS = THREE.RepeatWrapping;
  tireBumpTex.wrapT = THREE.RepeatWrapping;
  tireBumpTex.repeat.set(6, 1);

  const tireRubber = new THREE.MeshStandardMaterial({
    color: 0x141517,
    roughness: 0.88,
    metalness: 0.02,
    bumpMap: tireBumpTex,
    bumpScale: 0.015,
  });

  const glassTinted = new THREE.MeshPhysicalMaterial({
    color: 0x0a0d0b,
    roughness: 0.04,
    metalness: 0.26,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    envMapIntensity: 1.4,
    transparent: true,
    opacity: 0.86,
  });

  const windshieldGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x101614,
    roughness: 0.03,
    metalness: 0.18,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    envMapIntensity: 1.55,
    transparent: true,
    opacity: 0.66,
    side: THREE.DoubleSide,
  });

  const interiorCloth = new THREE.MeshStandardMaterial({
    color: 0x2c2d28,
    roughness: 0.84,
    metalness: 0.0,
  });

  const sageAccent = new THREE.MeshStandardMaterial({
    color: 0xb8d8ba,
    roughness: 0.36,
    metalness: 0.04,
  });

  const hvacWhite = new THREE.MeshStandardMaterial({
    color: 0xf4f2eb,
    roughness: 0.38,
    metalness: 0.08,
  });

  const headlightLed = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xfff6dc,
    emissiveIntensity: 1.7,
    roughness: 0.08,
  });

  const headlightYellowDrl = new THREE.MeshStandardMaterial({
    color: 0xf4c542,
    emissive: 0xf4c542,
    emissiveIntensity: 1.28,
    roughness: 0.14,
  });

  const amberSignal = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.95,
    roughness: 0.18,
  });

  const tailLightRed = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    emissive: 0xef4444,
    emissiveIntensity: 0.9,
    roughness: 0.18,
  });

  const reverseLens = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    emissive: 0xe2e8f0,
    emissiveIntensity: 0.45,
    roughness: 0.12,
  });

  const brakeCaliperMat = new THREE.MeshStandardMaterial({
    color: 0xf4c542,
    roughness: 0.35,
    metalness: 0.22,
  });

  const dashGlowMat = new THREE.MeshStandardMaterial({
    color: 0x161815,
    emissive: 0xf4c542,
    emissiveIntensity: 0.55,
    roughness: 0.2,
  });

  trackDisposables.push(
    tireBumpTex,
    paintYellow,
    paintYellowAccent,
    graphiteTrimMat,
    claddingDark,
    chassisUnder,
    chromeTrim,
    alloyMat,
    tireRubber,
    glassTinted,
    windshieldGlassMat,
    interiorCloth,
    sageAccent,
    hvacWhite,
    headlightLed,
    headlightYellowDrl,
    amberSignal,
    tailLightRed,
    reverseLens,
    brakeCaliperMat,
    dashGlowMat
  );

  // =====================================================================
  // INITIAL 3D SHOWCASE DIORAMA: LEFT & RIGHT 3D ROADS + 3D BUS STOP SHELTERS
  // =====================================================================
  const introDioramaGroup = new THREE.Group();
  const leftRoadSideGroup = new THREE.Group();
  const rightRoadSideGroup = new THREE.Group();
  const centerPadGroup = new THREE.Group();
  introDioramaGroup.add(centerPadGroup, leftRoadSideGroup, rightRoadSideGroup);
  scene.add(introDioramaGroup);

  const dioramaFadeMats: Array<{ mat: THREE.Material; baseOpacity: number }> = [];
  function trackDioramaPart(
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    baseOpacity = 1
  ) {
    trackDisposables.push(geo, mat);
    mat.transparent = true;
    mat.opacity = baseOpacity;
    dioramaFadeMats.push({ mat, baseOpacity });
  }

  const disposeStation = buildStation(centerPadGroup, trackDioramaPart);

  const busStopSignTex = makeCanvasTexture(
    256,
    256,
    (ctx) => {
      ctx.fillStyle = '#151714';
      ctx.fillRect(0, 0, 256, 256);
      ctx.strokeStyle = '#F4C542';
      ctx.lineWidth = 10;
      ctx.strokeRect(8, 8, 240, 240);
      drawRouteBridgeLogoMark(ctx, 78, 22, 100, '#F4C542', '#111111');
      ctx.fillStyle = '#FAFAF7';
      ctx.font = '800 32px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('BUS STOP', 128, 162);
      ctx.fillStyle = '#F4C542';
      ctx.font = '700 22px "JetBrains Mono", monospace';
      ctx.fillText('ROUTEBRIDGE', 128, 206);
    },
    true,
    maxAniso
  );
  trackDisposables.push(busStopSignTex);

  function buildSideRoadAndBusStop(targetGroup: THREE.Group, sideSign: -1 | 1) {
    const walkX = sideSign * 3.5;
    const shelterX = sideSign * 4.12;
    const curbYellowMat = new THREE.MeshStandardMaterial({
      color: 0xe6b11e,
      roughness: 0.45,
      metalness: 0.1,
    });
    const steelMat = new THREE.MeshStandardMaterial({
      color: 0x202224,
      roughness: 0.36,
      metalness: 0.65,
    });
    const shelterGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0x9fb8a8,
      roughness: 0.08,
      metalness: 0.1,
      transparent: true,
      opacity: 0.34,
    });
    const signBoardMat = new THREE.MeshStandardMaterial({
      map: busStopSignTex,
      emissive: 0xf4c542,
      emissiveMap: busStopSignTex,
      emissiveIntensity: 0.35,
      roughness: 0.28,
    });
    const lampGlowMat = new THREE.MeshStandardMaterial({
      color: 0xfff3d1,
      emissive: 0xf4c542,
      emissiveIntensity: 1.2,
      roughness: 0.15,
    });

    const poleGeo = new THREE.CylinderGeometry(0.036, 0.04, 1.56, 12);
    const roofGeo = new THREE.BoxGeometry(0.95, 0.07, 2.35);
    const roofTrimGeo = new THREE.BoxGeometry(0.99, 0.04, 2.39);
    const backWallGeo = new THREE.BoxGeometry(0.04, 1.38, 2.1);
    const benchSeatGeo = new THREE.BoxGeometry(0.32, 0.06, 1.38);
    const benchLegGeo = new THREE.BoxGeometry(0.28, 0.32, 0.07);
    const signPoleGeo = new THREE.CylinderGeometry(0.032, 0.036, 2.15, 12);
    const signCubeGeo = new THREE.BoxGeometry(0.1, 0.62, 0.62);
    const lampPostGeo = new THREE.CylinderGeometry(0.028, 0.036, 2.65, 10);
    const lampArmGeo = new THREE.BoxGeometry(0.55, 0.045, 0.06);
    const lampBulbGeo = new THREE.BoxGeometry(0.22, 0.04, 0.11);

    [
      [poleGeo, steelMat, 1],
      [roofGeo, steelMat, 1],
      [roofTrimGeo, curbYellowMat, 1],
      [backWallGeo, shelterGlassMat, 0.34],
      [benchSeatGeo, steelMat, 1],
      [benchLegGeo, steelMat, 1],
      [signPoleGeo, steelMat, 1],
      [signCubeGeo, signBoardMat, 1],
      [lampPostGeo, steelMat, 1],
      [lampArmGeo, steelMat, 1],
      [lampBulbGeo, lampGlowMat, 1],
    ].forEach(([g, m, op]) =>
      trackDioramaPart(g as THREE.BufferGeometry, m as THREE.Material, op as number)
    );

    // 3D Bus Stop Shelter (glass wall, steel frame, yellow-trimmed canopy, bench)
    const shelter = new THREE.Group();
    shelter.position.set(shelterX, 0.116, -0.7);
    shelter.rotation.y = -sideSign * 1.12;
    shelter.scale.y = 1.22;
    targetGroup.add(shelter);

    [-0.95, 0.95].forEach((pz) => {
      const col = new THREE.Mesh(poleGeo, steelMat);
      col.position.set(-sideSign * 0.25, 0.78, pz);
      if (renderShadows) col.castShadow = true;
      shelter.add(col);
    });

    const roof = new THREE.Mesh(roofGeo, steelMat);
    roof.position.set(sideSign * 0.05, 1.56, 0);
    roof.rotation.z = sideSign * -0.05;
    if (renderShadows) roof.castShadow = true;
    const roofTrim = new THREE.Mesh(roofTrimGeo, curbYellowMat);
    roofTrim.position.set(sideSign * 0.05, 1.6, 0);
    roofTrim.rotation.z = sideSign * -0.05;
    shelter.add(roof, roofTrim);

    const glassWall = new THREE.Mesh(backWallGeo, shelterGlassMat);
    glassWall.position.set(-sideSign * 0.25, 0.76, 0);
    shelter.add(glassWall);

    const schedule = makeCanvasTexture(256, 384, ctx => {
      ctx.fillStyle = '#f6f5eb';
      ctx.fillRect(0, 0, 256, 384);
      ctx.fillStyle = '#162131';
      ctx.fillRect(0, 0, 256, 76);
      ctx.fillStyle = '#ffbd12';
      ctx.font = 'bold 45px sans-serif';
      ctx.fillText(sideSign < 0 ? 'A  Campus' : 'B  Express', 12, 52);
      ctx.fillRect(28, 104, 8, 224);
      for (let i = 0; i < 5; i++) {
        ctx.fillStyle = '#182132';
        ctx.fillRect(18, 100 + i * 55, 28, 22);
        ctx.fillRect(60, 100 + i * 55, 162 - (i % 3) * 30, 10);
        ctx.fillRect(60, 117 + i * 55, 94, 6);
      }
    });
    trackDisposables.push(schedule);
    const panel = new THREE.BoxGeometry(.045, 1.06, .65);
    const printed = new THREE.MeshBasicMaterial({ map: schedule });
    trackDioramaPart(panel, printed);
    const board = new THREE.Mesh(panel, printed);
    board.position.set(-sideSign * .2, .84, -.57);
    shelter.add(board);
    const strip = new THREE.BoxGeometry(.045, .035, 2.2);
    trackDioramaPart(strip, lampGlowMat);
    const light = new THREE.Mesh(strip, lampGlowMat);
    light.position.set(sideSign * .44, 1.506, 0);
    shelter.add(light);
    const benchSeat = new THREE.Mesh(benchSeatGeo, steelMat);
    benchSeat.position.set(-sideSign * 0.06, 0.34, 0);
    shelter.add(benchSeat);
    [-0.5, 0.5].forEach((lz) => {
      const leg = new THREE.Mesh(benchLegGeo, steelMat);
      leg.position.set(-sideSign * 0.06, 0.16, lz);
      shelter.add(leg);
    });

    // 3D RouteBridge Bus Stop Sign Totem Pole beside shelter
    const signPole = new THREE.Mesh(signPoleGeo, steelMat);
    signPole.position.set(walkX, 1.18, 1.13);
    if (renderShadows) signPole.castShadow = true;
    const signHead = new THREE.Mesh(signCubeGeo, signBoardMat);
    signHead.position.set(walkX, 2.15, 1.13);
    signHead.rotation.y = sideSign * 1.34;
    targetGroup.add(signPole, signHead);

    // 3D Street Lamp behind sidewalk
    const lampPost = new THREE.Mesh(lampPostGeo, steelMat);
    lampPost.position.set(walkX - sideSign * 0.28, 1.32, -1.75);
    const lampArm = new THREE.Mesh(lampArmGeo, steelMat);
    lampArm.position.set(walkX, 2.62, -1.75);
    const lampBulb = new THREE.Mesh(lampBulbGeo, lampGlowMat);
    lampBulb.position.set(walkX + sideSign * 0.18, 2.58, -1.75);
    targetGroup.add(lampPost, lampArm, lampBulb);
  }

  buildSideRoadAndBusStop(leftRoadSideGroup, -1);
  buildSideRoadAndBusStop(rightRoadSideGroup, 1);

  // =====================================================================
  // 3D ROUTEBRIDGE SHUTTLE VAN HIERARCHY
  // =====================================================================
  const vanRoot = new THREE.Group();
  const suspensionBody = new THREE.Group();
  vanRoot.add(suspensionBody);

  function addPart(
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
    rx = 0,
    ry = 0,
    rz = 0,
    parent: THREE.Object3D = suspensionBody,
    cast = true
  ): THREE.Mesh {
    trackDisposables.push(geo);
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    if (renderShadows && cast) m.castShadow = true;
    parent.add(m);
    return m;
  }

  // 1. LOWER CHASSIS & SCULPTED BODY BELTLINE
  const lowerProfile = new THREE.Shape();
  lowerProfile.moveTo(-2.74, 0.36);
  lowerProfile.lineTo(-1.94, 0.36);
  lowerProfile.absarc(-1.48, 0.42, 0.47, Math.PI, 0, true);
  lowerProfile.lineTo(1.25, 0.36);
  lowerProfile.absarc(1.72, 0.42, 0.47, Math.PI, 0, true);
  lowerProfile.lineTo(2.65, 0.39);
  lowerProfile.quadraticCurveTo(2.82, 0.45, 2.81, 0.72);
  lowerProfile.lineTo(2.74, 1.0);
  lowerProfile.quadraticCurveTo(2.66, 1.15, 2.44, 1.2);
  lowerProfile.lineTo(1.58, 1.26);
  lowerProfile.lineTo(-2.68, 1.26);
  lowerProfile.quadraticCurveTo(-2.77, 1.24, -2.76, 1.1);
  lowerProfile.lineTo(-2.74, 0.36);

  const lowerGeo = new THREE.ExtrudeGeometry(lowerProfile, {
    depth: 1.84,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.06,
    bevelSegments: 4,
    curveSegments: 18,
  });
  lowerGeo.rotateY(-Math.PI / 2);
  lowerGeo.translate(0.92, 0, 0);
  addPart(lowerGeo, paintYellow, 0, 0, 0);

  // 2. UPPER GREENHOUSE CABIN WITH OPEN FRONT WINDSHIELD FRAME, REAL A-PILLARS & CROWNED ROOF
  // Passenger & cargo greenhouse starts behind front door B-pillar (z = +0.52) so front cabin is genuinely open behind glass
  const upperRearProfile = new THREE.Shape();
  upperRearProfile.moveTo(-2.68, 1.22);
  upperRearProfile.lineTo(0.54, 1.22);
  upperRearProfile.lineTo(0.54, 2.35);
  upperRearProfile.lineTo(-2.5, 2.35);
  upperRearProfile.quadraticCurveTo(-2.7, 2.33, -2.72, 2.12);
  upperRearProfile.lineTo(-2.68, 1.22);

  const upperRearGeo = new THREE.ExtrudeGeometry(upperRearProfile, {
    depth: 1.66,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.065,
    bevelSegments: 3,
    curveSegments: 14,
  });
  upperRearGeo.rotateY(-Math.PI / 2);
  upperRearGeo.translate(0.83, 0, 0);
  const urPos = upperRearGeo.attributes.position;
  for (let i = 0; i < urPos.count; i++) {
    const py = urPos.getY(i);
    const px = urPos.getX(i);
    if (py > 1.24) {
      const t = Math.min(1, (py - 1.24) / 1.12);
      urPos.setX(i, px * (1 - t * 0.1));
    }
  }
  upperRearGeo.computeVertexNormals();
  addPart(upperRearGeo, paintYellow, 0, 0, 0);

  // Front Cab Roof Header Canopy (z = +0.52 forward to +0.96, connecting cleanly into A-pillars & roof crown)
  const cabRoofProfile = new THREE.Shape();
  cabRoofProfile.moveTo(0.48, 2.23);
  cabRoofProfile.lineTo(1.01, 2.21);
  cabRoofProfile.quadraticCurveTo(0.93, 2.34, 0.74, 2.36);
  cabRoofProfile.lineTo(0.48, 2.36);
  cabRoofProfile.closePath();

  const cabRoofGeo = new THREE.ExtrudeGeometry(cabRoofProfile, {
    depth: 1.5,
    bevelEnabled: true,
    bevelThickness: 0.07,
    bevelSize: 0.055,
    bevelSegments: 3,
    curveSegments: 10,
  });
  cabRoofGeo.rotateY(-Math.PI / 2);
  cabRoofGeo.translate(0.75, 0, 0);
  addPart(cabRoofGeo, paintYellow, 0, 0, 0);

  // Sculpted Front Door Top Window Header Rails, B-Pillar Uprights & Sloped A-Pillars (Left & Right)
  [-1, 1].forEach((side) => {
    const pillarShape = new THREE.Shape();
    pillarShape.moveTo(1.56, 1.22);
    pillarShape.lineTo(1.44, 1.22);
    pillarShape.lineTo(0.92, 2.24);
    pillarShape.lineTo(0.5, 2.24);
    pillarShape.lineTo(0.5, 2.35);
    pillarShape.lineTo(0.96, 2.35);
    pillarShape.quadraticCurveTo(1.03, 2.31, 1.07, 2.21);
    pillarShape.lineTo(1.56, 1.22);

    const pillarGeo = new THREE.ExtrudeGeometry(pillarShape, {
      depth: 0.11,
      bevelEnabled: true,
      bevelThickness: 0.025,
      bevelSize: 0.02,
      bevelSegments: 2,
    });
    pillarGeo.rotateY(-Math.PI / 2);
    pillarGeo.translate(side > 0 ? 0.875 : -0.765, 0, 0);
    const pPos = pillarGeo.attributes.position;
    for (let i = 0; i < pPos.count; i++) {
      const py = pPos.getY(i);
      const px = pPos.getX(i);
      if (py > 1.24) {
        const t = Math.min(1, (py - 1.24) / 1.12);
        pPos.setX(i, px * (1 - t * 0.1));
      }
    }
    pillarGeo.computeVertexNormals();
    addPart(pillarGeo, paintYellow, 0, 0, 0);
  });

  // Crowned Roof Panel spanning smoothly across top (arched upward in +Y along X)
  const roofCapGeo = new THREE.CylinderGeometry(
    0.84,
    0.84,
    3.38,
    24,
    1,
    false,
    -Math.PI * 0.25,
    Math.PI * 0.5
  );
  roofCapGeo.rotateX(-Math.PI / 2);
  roofCapGeo.scale(1.28, 0.14, 1.0);
  addPart(roofCapGeo, paintYellowAccent, 0, 2.332, -0.84);

  // Underbody frame + recessed dark inner wheel wells
  addPart(new THREE.BoxGeometry(1.56, 0.16, 4.9), chassisUnder, 0, 0.34, -0.02);
  [-1, 1].forEach((side) => {
    [1.72, -1.48].forEach((wz) => {
      const linerGeo = new THREE.CylinderGeometry(0.45, 0.45, 0.36, 18, 1, false, 0, Math.PI);
      linerGeo.rotateZ(Math.PI / 2);
      addPart(linerGeo, chassisUnder, side * 0.78, 0.42, wz, 0, 0, 0, suspensionBody, false);
    });
  });

  // 3. DETAILED CABIN INTERIOR (Visible inside open cabin behind translucent curved windshield)
  addPart(new THREE.BoxGeometry(1.52, 0.06, 4.2), chassisUnder, 0, 0.54, -0.35, 0, 0, 0, suspensionBody, false);
  // Sculpted Dashboard + Illuminated Instrument Cluster + Nav Display Screen
  addPart(new THREE.BoxGeometry(1.48, 0.32, 0.42), claddingDark, 0, 1.12, 1.2, -0.15, 0, 0, suspensionBody, false);
  addPart(new THREE.BoxGeometry(0.4, 0.13, 0.05), dashGlowMat, -0.42, 1.29, 1.12, 0.2, 0, 0, suspensionBody, false);
  addPart(new THREE.BoxGeometry(0.26, 0.16, 0.04), dashGlowMat, 0.02, 1.28, 1.16, -0.1, 0, 0, suspensionBody, false);
  // Steering column + wheel
  addPart(new THREE.CylinderGeometry(0.03, 0.03, 0.3, 10), claddingDark, -0.42, 1.24, 1.02, 0.85, 0, 0, suspensionBody, false);
  addPart(new THREE.TorusGeometry(0.15, 0.022, 10, 22), claddingDark, -0.42, 1.35, 0.9, -0.65, 0, 0, suspensionBody, false);
  [-0.42, 0.42].forEach((sx) => {
    addPart(new THREE.BoxGeometry(0.4, 0.14, 0.42), interiorCloth, sx, 0.92, 0.64, 0, 0, 0, suspensionBody, false);
    addPart(new THREE.BoxGeometry(0.38, 0.58, 0.13), interiorCloth, sx, 1.22, 0.44, -0.14, 0, 0, suspensionBody, false);
    addPart(new THREE.BoxGeometry(0.2, 0.16, 0.09), sageAccent, sx, 1.58, 0.4, -0.05, 0, 0, suspensionBody, false);
  });
  [-0.12, -0.92, -1.72].forEach((sz) => {
    [-0.42, 0.42].forEach((sx) => {
      addPart(new THREE.BoxGeometry(0.38, 0.12, 0.36), interiorCloth, sx, 0.9, sz, 0, 0, 0, suspensionBody, false);
      addPart(new THREE.BoxGeometry(0.36, 0.54, 0.12), interiorCloth, sx, 1.18, sz - 0.15, -0.12, 0, 0, suspensionBody, false);
      addPart(new THREE.BoxGeometry(0.18, 0.14, 0.08), sageAccent, sx, 1.5, sz - 0.19, -0.05, 0, 0, suspensionBody, false);
    });
  });
  addPart(new THREE.BoxGeometry(0.22, 0.06, 0.045), claddingDark, 0, 1.98, 1.02, 0, 0, 0, suspensionBody, false);

  // 4. CURVED PANORAMIC WINDSHIELD (Flush between A-pillars, cowl & roof header — zero float or clipping)
  function buildCurvedWindshieldMesh(
    bottomHalfW: number,
    topHalfW: number,
    height: number,
    zCrown: number,
    zOffset: number
  ): THREE.PlaneGeometry {
    const geo = new THREE.PlaneGeometry(2, height, 20, 6);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const u = pos.getX(i); // -1..1
      const py = pos.getY(i);
      const v = (py + height * 0.5) / height; // 0 (bottom) .. 1 (top)
      const halfW = bottomHalfW + (topHalfW - bottomHalfW) * v;
      pos.setX(i, u * halfW);
      pos.setZ(i, zCrown * (1 - u * u) + zOffset);
    }
    geo.computeVertexNormals();
    return geo;
  }

  // Windshield center along A-pillar plane: bottom (y=1.26, z=1.49) -> top (y=2.24, z=0.98)
  const wsTilt = -Math.atan2(1.49 - 0.98, 2.24 - 1.26); // ~ -0.480 rad
  const wsSlopeLen = Math.hypot(1.49 - 0.98, 2.24 - 1.26); // ~ 1.105m
  const wsGroup = new THREE.Group();
  wsGroup.position.set(0, 1.75, 1.235);
  wsGroup.rotation.x = wsTilt;
  suspensionBody.add(wsGroup);

  // Dark rubber/urethane windshield surround gasket seated flush inside A-pillars
  const wsFrameGeo = buildCurvedWindshieldMesh(0.81, 0.735, wsSlopeLen + 0.04, 0.055, 0);
  addPart(wsFrameGeo, claddingDark, 0, 0, 0, 0, 0, 0, wsGroup, false);

  // Curved smoked panoramic glass panel proud of frame by +0.014m (zero z-fighting)
  const wsGlassGeo = buildCurvedWindshieldMesh(0.755, 0.68, wsSlopeLen - 0.07, 0.055, 0.014);
  addPart(wsGlassGeo, windshieldGlassMat, 0, -0.005, 0, 0, 0, 0, wsGroup, false);

  // Upper sun-visor frit band + subtle diagonal sky sheen on glass
  const wsVisorGeo = buildCurvedWindshieldMesh(0.695, 0.68, 0.12, 0.055, 0.017);
  addPart(wsVisorGeo, claddingDark, 0, wsSlopeLen * 0.5 - 0.095, 0, 0, 0, 0, wsGroup, false);

  const wsGlareMat = new THREE.MeshBasicMaterial({
    color: 0xe8eff2,
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
  });
  trackDisposables.push(wsGlareMat);
  addPart(new THREE.BoxGeometry(0.14, 0.72, 0.008), wsGlareMat, -0.32, -0.02, 0.062, 0, 0, 0.34, wsGroup, false);
  addPart(new THREE.BoxGeometry(0.05, 0.68, 0.008), wsGlareMat, -0.14, -0.02, 0.068, 0, 0, 0.34, wsGroup, false);

  // Articulated Dual Windshield Wipers mounted on lower cowl
  [-0.34, 0.26].forEach((wx) => {
    addPart(new THREE.BoxGeometry(0.03, 0.5, 0.025), claddingDark, wx + 0.15, -wsSlopeLen * 0.5 + 0.18, 0.065, 0, 0, -1.12, wsGroup, false);
    addPart(new THREE.CylinderGeometry(0.024, 0.024, 0.036, 10), claddingDark, wx - 0.06, -wsSlopeLen * 0.5 + 0.07, 0.06, Math.PI / 2, 0, 0, wsGroup, false);
  });

  // Sculpted Hood Creases, Cowl Intake & Signature LED Grille Light Bar
  addPart(new THREE.BoxGeometry(1.38, 0.032, 0.16), claddingDark, 0, 1.27, 1.58, 0.12, 0, 0);
  [-0.48, 0.48].forEach((hx) => {
    addPart(new THREE.BoxGeometry(0.032, 0.018, 0.9), paintYellowAccent, hx, 1.22, 2.04, 0.09, 0, 0, suspensionBody, false);
  });
  addPart(new THREE.BoxGeometry(0.3, 0.025, 0.06), graphiteTrimMat, 0, 1.15, 2.48, -0.35, 0, 0);

  // Slatted Blackout Grille + Full-Width Signature DRL Bar + Chrome RouteBridge Crest
  addPart(new THREE.BoxGeometry(1.15, 0.4, 0.09), claddingDark, 0, 0.84, 2.815, -0.06, 0, 0);
  addPart(new THREE.BoxGeometry(1.16, 0.028, 0.095), headlightYellowDrl, 0, 0.99, 2.83, -0.06, 0, 0);
  [-0.08, 0.01, 0.09].forEach((gy) => {
    addPart(new THREE.BoxGeometry(1.16, 0.024, 0.095), chromeTrim, 0, 0.81 + gy, 2.83, -0.06, 0, 0);
  });
  addPart(new THREE.CylinderGeometry(0.105, 0.105, 0.06, 24), chromeTrim, 0, 0.84, 2.861, Math.PI / 2, 0, 0);
  addPart(new THREE.CylinderGeometry(0.08, 0.08, 0.068, 24), headlightYellowDrl, 0, 0.84, 2.87, Math.PI / 2, 0, 0);
  addPart(new THREE.BoxGeometry(1.22, 0.04, 0.09), graphiteTrimMat, 0, 0.64, 2.78, -0.06, 0, 0);

  // Sculpted Front Bumper, Chin Lip, Air Intake Mesh & Dual Projector Fog Lights + Multi-Element LED Headlights
  addPart(new THREE.BoxGeometry(1.96, 0.27, 0.25), claddingDark, 0, 0.45, 2.71);
  addPart(new THREE.BoxGeometry(1.1, 0.13, 0.065), chassisUnder, 0, 0.42, 2.815);
  addPart(new THREE.BoxGeometry(1.86, 0.04, 0.24), graphiteTrimMat, 0, 0.32, 2.72);

  [-1, 1].forEach((s) => {
    addPart(new THREE.BoxGeometry(0.14, 0.27, 0.48), claddingDark, s * 0.93, 0.45, 2.56);
    // Chrome-ringed bumper fog projector
    addPart(new THREE.CylinderGeometry(0.075, 0.075, 0.055, 18), chromeTrim, s * 0.72, 0.46, 2.815, Math.PI / 2, 0, 0);
    addPart(new THREE.CylinderGeometry(0.054, 0.054, 0.062, 18), headlightLed, s * 0.72, 0.46, 2.82, Math.PI / 2, 0, 0);

    // Multi-Element LED Headlight Cluster (Dual Projectors + C-Shaped Yellow DRL + Corner Turn Fin)
    const hlGroup = new THREE.Group();
    hlGroup.position.set(s * 0.75, 0.86, 2.796);
    hlGroup.rotation.y = s * 0.22;
    suspensionBody.add(hlGroup);
    addPart(new THREE.BoxGeometry(0.4, 0.24, 0.15), claddingDark, 0, 0, 0, 0, 0, 0, hlGroup);
    addPart(new THREE.BoxGeometry(0.35, 0.18, 0.06), chromeTrim, 0, 0, 0.05, 0, 0, 0, hlGroup);
    // Outer C-shaped Golden DRL brow + vertical inner leg
    addPart(new THREE.BoxGeometry(0.32, 0.028, 0.075), headlightYellowDrl, 0, 0.082, 0.064, 0, 0, 0, hlGroup);
    addPart(new THREE.BoxGeometry(0.028, 0.15, 0.075), headlightYellowDrl, -s * 0.15, 0.01, 0.064, 0, 0, 0, hlGroup);
    // Dual LED Projector Lenses with Chrome Rings
    addPart(new THREE.CylinderGeometry(0.054, 0.054, 0.065, 18), chromeTrim, -s * 0.06, 0.005, 0.058, Math.PI / 2, 0, 0, hlGroup);
    addPart(new THREE.CylinderGeometry(0.042, 0.042, 0.072, 18), headlightLed, -s * 0.06, 0.005, 0.06, Math.PI / 2, 0, 0, hlGroup);
    addPart(new THREE.CylinderGeometry(0.048, 0.048, 0.065, 18), chromeTrim, s * 0.045, 0.005, 0.058, Math.PI / 2, 0, 0, hlGroup);
    addPart(new THREE.CylinderGeometry(0.036, 0.036, 0.072, 18), headlightLed, s * 0.045, 0.005, 0.06, Math.PI / 2, 0, 0, hlGroup);
    // Amber outer turn signal bar + white lower DRL accent
    addPart(new THREE.BoxGeometry(0.072, 0.12, 0.072), amberSignal, s * 0.138, 0.005, 0.062, 0, 0, 0, hlGroup);
    addPart(new THREE.BoxGeometry(0.24, 0.024, 0.072), headlightLed, -s * 0.02, -0.068, 0.064, 0, 0, 0, hlGroup);
  });

  // 5. SIDE PROFILE: FLARED WHEEL ARCHES, CLADDING, FLUSH SLOPED WINDOWS, LIVERY, MIRRORS, SLIDING DOOR
  const liveryTex = makeCanvasTexture(
    512,
    256,
    (ctx) => {
      ctx.clearRect(0, 0, 512, 256);
      ctx.fillStyle = '#141517';
      ctx.fillRect(10, 174, 492, 18);
      ctx.fillStyle = '#B8D8BA';
      ctx.fillRect(10, 194, 492, 7);
      drawRouteBridgeLogoMark(ctx, 20, 44, 92, '#111111', '#F4C542');
      ctx.fillStyle = '#111111';
      ctx.font = '800 54px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.textBaseline = 'middle';
      ctx.fillText('RouteBridge', 126, 82);
      ctx.font = '700 20px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillStyle = '#1B1D19';
      ctx.fillText('COLLEGE SHUTTLE', 128, 128);
    },
    true,
    maxAniso
  );
  trackDisposables.push(liveryTex);

  const slidingDoorGroup = new THREE.Group();
  suspensionBody.add(slidingDoorGroup);

  function addFlushSideWindow(
    side: number,
    zBottomFront: number,
    zTopFront: number,
    zRear: number,
    yBottom: number,
    yTop: number,
    parent: THREE.Object3D = suspensionBody,
    xPush = 0,
    solidBacking = false
  ) {
    const winMidY = (yBottom + yTop) * 0.5;
    const tMid = Math.max(0, Math.min(1, (winMidY - 1.24) / 1.12));
    // upperRearGeo outer wall sits at x = ±0.91 * (1 - t * 0.1); place frames cleanly flush/proud on exterior
    const wallX = 0.912 * (1 - tMid * 0.1) + xPush;
    const tiltZ = side * 0.08;

    const frameShape = new THREE.Shape();
    frameShape.moveTo(zRear, yBottom - winMidY);
    frameShape.lineTo(zBottomFront, yBottom - winMidY);
    frameShape.lineTo(zTopFront, yTop - winMidY);
    frameShape.lineTo(zRear, yTop - winMidY);
    frameShape.closePath();

    const frameDepth = solidBacking ? 0.046 : 0.022;
    const frameGeo = new THREE.ExtrudeGeometry(frameShape, {
      depth: frameDepth,
      bevelEnabled: false,
    });
    frameGeo.rotateY(-Math.PI / 2);
    frameGeo.translate(frameDepth * 0.5, 0, 0);
    const frameCenterOffset = solidBacking ? -0.008 : 0.004;
    addPart(frameGeo, claddingDark, side * (wallX + frameCenterOffset), winMidY, 0, 0, 0, tiltZ, parent, false);

    const inset = 0.044;
    const glassShape = new THREE.Shape();
    glassShape.moveTo(zRear + inset, yBottom - winMidY + inset);
    glassShape.lineTo(zBottomFront - inset, yBottom - winMidY + inset);
    glassShape.lineTo(zTopFront - inset * 1.15, yTop - winMidY - inset);
    glassShape.lineTo(zRear + inset, yTop - winMidY - inset);
    glassShape.closePath();

    const glassGeo = new THREE.ExtrudeGeometry(glassShape, {
      depth: 0.014,
      bevelEnabled: false,
    });
    glassGeo.rotateY(-Math.PI / 2);
    glassGeo.translate(0.007, 0, 0);
    addPart(glassGeo, glassTinted, side * (wallX + 0.013), winMidY, 0, 0, 0, tiltZ, parent, false);

    // Subtle specular reflection stripe across each side window for instant glass readability
    const zMid = (zRear + (zBottomFront + zTopFront) * 0.5) * 0.5;
    const spanH = yTop - yBottom - inset * 2.4;
    if (spanH > 0.25) {
      addPart(
        new THREE.BoxGeometry(0.003, spanH * 0.72, 0.055),
        wsGlareMat,
        side * (wallX + 0.023),
        winMidY,
        zMid + 0.06,
        -0.28,
        0,
        tiltZ,
        parent,
        false
      );
    }
  }

  [-1, 1].forEach((side) => {
    const xBody = side * 0.975;

    addPart(new THREE.BoxGeometry(0.05, 0.24, 2.22), claddingDark, xBody, 0.44, 0.12);
    addPart(new THREE.BoxGeometry(0.05, 0.22, 0.48), claddingDark, xBody, 0.44, 2.38);
    addPart(new THREE.BoxGeometry(0.05, 0.22, 0.68), claddingDark, xBody, 0.44, -2.35);

    [1.72, -1.48].forEach((wz) => {
      const flareGeo = new THREE.TorusGeometry(0.47, 0.046, 10, 24, Math.PI);
      flareGeo.rotateY(Math.PI / 2);
      addPart(flareGeo, claddingDark, side * 0.975, 0.42, wz);
    });

    [-2.2, 0.15, 2.35].forEach((mz) => {
      addPart(new THREE.BoxGeometry(0.025, 0.035, 0.12), amberSignal, side * 1.0, 0.45, mz);
    });

    // Driver & Co-Driver Front Door Windows (full opening from beltline to header, tucked cleanly behind A-pillar)
    addFlushSideWindow(side, 1.38, 0.94, 0.58, 1.30, 2.18, suspensionBody, -0.012, true);
    // Crisp B-pillar upright + front door beltline weatherstrip
    addPart(new THREE.BoxGeometry(0.045, 0.98, 0.075), claddingDark, side * 0.875, 1.76, 0.56, 0, 0, side * 0.08, suspensionBody, false);
    addPart(new THREE.BoxGeometry(0.042, 0.036, 0.88), graphiteTrimMat, side * 0.905, 1.295, 1.02, 0, 0, 0, suspensionBody, false);

    addPart(new THREE.BoxGeometry(0.018, 0.72, 0.015), claddingDark, xBody, 0.88, 0.45);
    addPart(new THREE.BoxGeometry(0.04, 0.055, 0.18), claddingDark, side * 0.99, 1.12, 0.6);

    // Dual-Arm Wing Mirrors with LED Turn Strip
    const mGroup = new THREE.Group();
    mGroup.position.set(side * 1.0, 1.46, 1.34);
    suspensionBody.add(mGroup);
    addPart(new THREE.BoxGeometry(0.22, 0.032, 0.038), claddingDark, side * 0.1, 0.11, 0, 0, 0, side * 0.12, mGroup);
    addPart(new THREE.BoxGeometry(0.22, 0.032, 0.038), claddingDark, side * 0.1, -0.08, 0, 0, 0, -side * 0.1, mGroup);
    addPart(new THREE.BoxGeometry(0.1, 0.32, 0.17), claddingDark, side * 0.21, 0.02, -0.02, 0, 0, 0, mGroup);
    addPart(new THREE.BoxGeometry(0.018, 0.17, 0.13), chromeTrim, side * 0.21, 0.08, -0.095, 0, 0, 0, mGroup);
    addPart(new THREE.BoxGeometry(0.018, 0.08, 0.12), chromeTrim, side * 0.21, -0.08, -0.095, 0, 0, 0, mGroup);
    addPart(new THREE.BoxGeometry(0.026, 0.038, 0.1), headlightYellowDrl, side * 0.255, 0.02, 0.02, 0, 0, 0, mGroup);
    addPart(new THREE.BoxGeometry(0.1, 0.025, 0.174), graphiteTrimMat, side * 0.21, 0.175, -0.02, 0, 0, 0, mGroup);

    if (side > 0) {
      // Right side: Sliding passenger door + flush passenger windows (middle & rear seat rows)
      addPart(new THREE.BoxGeometry(0.025, 0.025, 1.65), chromeTrim, side * 0.985, 1.24, -0.55);
      addPart(new THREE.BoxGeometry(0.13, 0.04, 1.06), alloyMat, side * 1.01, 0.3, -0.22);
      addPart(new THREE.BoxGeometry(0.036, 0.72, 1.1), paintYellow, side * 0.98, 0.88, -0.2, 0, 0, 0, slidingDoorGroup);
      addPart(new THREE.BoxGeometry(0.042, 0.036, 1.08), graphiteTrimMat, side * 0.984, 1.2, -0.2, 0, 0, 0, slidingDoorGroup);
      addFlushSideWindow(side, 0.36, 0.36, -0.74, 1.34, 2.12, slidingDoorGroup, 0.014);
      addPart(new THREE.BoxGeometry(0.04, 0.055, 0.18), claddingDark, side * 0.998, 1.12, 0.2, 0, 0, 0, slidingDoorGroup);

      // Two rear passenger seat window bays (separated by C/D pillar trim)
      addFlushSideWindow(side, -0.88, -0.88, -1.62, 1.34, 2.12, suspensionBody, 0);
      addFlushSideWindow(side, -1.72, -1.72, -2.44, 1.34, 2.12, suspensionBody, 0);
      addPart(new THREE.BoxGeometry(0.04, 0.036, 1.64), graphiteTrimMat, side * 0.955, 1.26, -1.68);
    } else {
      // Left side: Three distinct rear passenger seat windows matching right-side seating rows
      addFlushSideWindow(side, 0.42, 0.42, -0.82, 1.34, 2.12, suspensionBody, 0);
      addFlushSideWindow(side, -0.94, -0.94, -1.64, 1.34, 2.12, suspensionBody, 0);
      addFlushSideWindow(side, -1.74, -1.74, -2.44, 1.34, 2.12, suspensionBody, 0);
      addPart(new THREE.BoxGeometry(0.04, 0.036, 2.94), graphiteTrimMat, side * 0.955, 1.26, -1.04);
      addPart(new THREE.BoxGeometry(0.022, 0.18, 0.18), claddingDark, xBody, 0.88, 0.12);
    }

    const liveryPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(1.88, 0.94),
      new THREE.MeshBasicMaterial({ map: liveryTex, transparent: true })
    );
    liveryPlane.position.set(side * 0.99, 0.88, -1.58);
    liveryPlane.rotation.y = side * (Math.PI / 2);
    suspensionBody.add(liveryPlane);
    trackDisposables.push(liveryPlane.geometry);
    trackDisposables.push(liveryPlane.material);
  });

  // 6. ATTACHED ROUTEBRIDGE ROOF BRANDING (Flush Curved Roof Graphic + Integrated Front Roof Header — Zero Clipping)
  const roofSignTex = makeCanvasTexture(
    1024,
    192,
    (ctx) => {
      ctx.fillStyle = '#F4C542';
      ctx.fillRect(0, 0, 1024, 192);
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 14;
      ctx.strokeRect(7, 7, 1010, 178);

      const logoSize = 132;
      drawRouteBridgeLogoMark(ctx, 34, 30, logoSize, '#111111', '#F4C542');

      ctx.fillStyle = '#111111';
      ctx.textBaseline = 'middle';
      let fontSize = 104;
      ctx.font = `800 ${fontSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
      const textStartX = 194;
      const maxTextW = 794;
      const measured = ctx.measureText('RouteBridge').width;
      if (measured > maxTextW) {
        fontSize = Math.floor(fontSize * (maxTextW / measured));
        ctx.font = `800 ${fontSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
      }
      const actualW = ctx.measureText('RouteBridge').width;
      ctx.fillText('RouteBridge', textStartX + Math.max(0, (maxTextW - actualW) * 0.42), 98);
    },
    true,
    maxAniso
  );
  trackDisposables.push(roofSignTex);

  const roofSignFaceMat = new THREE.MeshStandardMaterial({
    map: roofSignTex,
    emissive: 0xf4c542,
    emissiveMap: roofSignTex,
    emissiveIntensity: 0.62,
    roughness: 0.24,
    metalness: 0.04,
  });
  trackDisposables.push(roofSignFaceMat);

  // Integrated Aerodynamic Front Roof Destination Header (seated cleanly onto roof crown at z = +0.68)
  const topperGroup = new THREE.Group();
  topperGroup.position.set(0, 2.415, 0.68);
  suspensionBody.add(topperGroup);

  const headerBase = new THREE.Mesh(new THREE.BoxGeometry(1.34, 0.05, 0.32), claddingDark);
  headerBase.position.set(0, 0.025, 0);
  topperGroup.add(headerBase);
  trackDisposables.push(headerBase.geometry);

  const signHousingShape = new THREE.Shape();
  signHousingShape.moveTo(-0.145, 0);
  signHousingShape.lineTo(0.145, 0);
  signHousingShape.lineTo(0.105, 0.26);
  signHousingShape.quadraticCurveTo(0, 0.295, -0.105, 0.26);
  signHousingShape.closePath();

  const signHousingGeo = new THREE.ExtrudeGeometry(signHousingShape, {
    depth: 1.28,
    bevelEnabled: true,
    bevelThickness: 0.018,
    bevelSize: 0.014,
    bevelSegments: 2,
  });
  signHousingGeo.rotateY(Math.PI / 2);
  signHousingGeo.translate(-0.64, 0.035, 0);
  addPart(signHousingGeo, graphiteTrimMat, 0, 0, 0, 0, 0, 0, topperGroup);

  // Exact housing wall slope = atan2(0.145 - 0.105, 0.26) = 0.1526 rad; place both faces proud of bevel (+0.014)
  const housingSlope = Math.atan2(0.145 - 0.105, 0.26);
  const frontFacePivot = new THREE.Group();
  frontFacePivot.position.set(0, 0.168, 0.15);
  frontFacePivot.rotation.x = -housingSlope;
  topperGroup.add(frontFacePivot);
  const frontSignFace = new THREE.Mesh(new THREE.PlaneGeometry(1.22, 0.22), roofSignFaceMat);
  frontFacePivot.add(frontSignFace);
  trackDisposables.push(frontSignFace.geometry);

  const rearFacePivot = new THREE.Group();
  rearFacePivot.position.set(0, 0.168, -0.15);
  rearFacePivot.rotation.y = Math.PI;
  topperGroup.add(rearFacePivot);
  const rearSignFace = new THREE.Mesh(new THREE.PlaneGeometry(1.22, 0.22), roofSignFaceMat);
  rearSignFace.rotation.x = -housingSlope;
  rearFacePivot.add(rearSignFace);
  trackDisposables.push(rearSignFace.geometry);

  // Flush Roof-Surface "RouteBridge" Graphic conforming cleanly to the curved roof crown
  const roofDeckTex = makeCanvasTexture(
    1024,
    384,
    (ctx) => {
      ctx.fillStyle = '#111214';
      ctx.beginPath();
      ctx.roundRect(10, 10, 1004, 364, 30);
      ctx.fill();
      ctx.strokeStyle = '#F4C542';
      ctx.lineWidth = 14;
      ctx.stroke();

      const logoSize = 200;
      const logoX = 48;
      drawRouteBridgeLogoMark(ctx, logoX, 92, logoSize, '#F4C542', '#111111');

      ctx.fillStyle = '#F4C542';
      ctx.textBaseline = 'middle';
      let fontSize = 112;
      ctx.font = `800 ${fontSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
      const textStartX = logoX + logoSize + 34;
      const maxTextW = 976 - textStartX;
      const measured = ctx.measureText('RouteBridge').width;
      if (measured > maxTextW) {
        fontSize = Math.floor(fontSize * (maxTextW / measured));
        ctx.font = `800 ${fontSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
      }
      const actualW = ctx.measureText('RouteBridge').width;
      const centeredX = textStartX + Math.max(0, (maxTextW - actualW) * 0.4);
      ctx.fillText('RouteBridge', centeredX, 194);
    },
    true,
    maxAniso
  );
  trackDisposables.push(roofDeckTex);

  const roofDeckMat = new THREE.MeshStandardMaterial({
    map: roofDeckTex,
    emissive: 0xf4c542,
    emissiveMap: roofDeckTex,
    emissiveIntensity: 0.48,
    roughness: 0.42,
    metalness: 0.02,
  });
  trackDisposables.push(roofDeckMat);

  // Curved roof decal matching roofCapGeo ellipse (rx=1.0752, ry=0.1176) seated +0.012m proud across the roof crown
  const roofDeckGeo = new THREE.PlaneGeometry(2.14, 1.24, 8, 16);
  const rdPos = roofDeckGeo.attributes.position;
  for (let i = 0; i < rdPos.count; i++) {
    const localY = rdPos.getY(i); // maps to transverse X across roof (-0.62 .. +0.62)
    const sag = Math.sqrt(Math.max(0, 1 - Math.pow(localY / 1.0752, 2))) * 0.1176;
    rdPos.setZ(i, sag);
  }
  roofDeckGeo.computeVertexNormals();

  const roofDeckGroup = new THREE.Group();
  roofDeckGroup.position.set(0, 2.344, -0.68);
  roofDeckGroup.rotation.y = -Math.PI / 2;
  suspensionBody.add(roofDeckGroup);

  const roofDeckPlate = new THREE.Mesh(roofDeckGeo, roofDeckMat);
  roofDeckPlate.rotation.x = -Math.PI / 2;
  roofDeckGroup.add(roofDeckPlate);
  trackDisposables.push(roofDeckGeo);

  // Compact Rear HVAC Climate Pod & Aerodynamic Rear Roof Spoiler + Roof Rails
  const hvacGroup = new THREE.Group();
  hvacGroup.position.set(0, 2.4, -2.14);
  suspensionBody.add(hvacGroup);
  addPart(new THREE.BoxGeometry(0.94, 0.11, 0.64), claddingDark, 0, 0.04, 0, 0, 0, 0, hvacGroup);
  addPart(new THREE.BoxGeometry(0.74, 0.06, 0.48), hvacWhite, 0, 0.095, -0.02, 0, 0, 0, hvacGroup);
  addPart(new THREE.BoxGeometry(0.86, 0.026, 0.56), graphiteTrimMat, 0, 0.015, 0, 0, 0, 0, hvacGroup);

  // Rear Roof Spoiler Wing Flush at Trailing Roof Edge
  addPart(new THREE.BoxGeometry(1.48, 0.07, 0.26), graphiteTrimMat, 0, 2.38, -2.6, -0.14, 0, 0);
  addPart(new THREE.BoxGeometry(1.44, 0.036, 0.14), paintYellowAccent, 0, 2.415, -2.63, -0.14, 0, 0);

  [-0.69, 0.69].forEach((rx) => {
    addPart(new THREE.BoxGeometry(0.05, 0.055, 3.32), claddingDark, rx, 2.435, -0.84);
    addPart(new THREE.BoxGeometry(0.025, 0.025, 0.2), headlightYellowDrl, rx, 2.455, 0.68);
    addPart(new THREE.BoxGeometry(0.025, 0.025, 0.2), headlightYellowDrl, rx, 2.455, -2.26);
  });

  [-0.56, -0.19, 0.19, 0.56].forEach((cx) => {
    addPart(new THREE.BoxGeometry(0.09, 0.04, 0.06), headlightYellowDrl, cx, 2.35, 0.89);
  });

  addPart(new THREE.ConeGeometry(0.042, 0.15, 6), claddingDark, 0, 2.44, -2.5, -0.35, 0, 0);

  [-1, 1].forEach((side) => {
    addPart(new THREE.BoxGeometry(0.06, 0.048, 2.2), graphiteTrimMat, side * 0.98, 0.56, 0.12);
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xfff3d1,
      transparent: true,
      opacity: 0.15,
      depthWrite: false,
    });
    trackDisposables.push(beamMat);
    const beamMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.64, 1.74), beamMat);
    beamMesh.rotation.x = -Math.PI / 2;
    beamMesh.position.set(side * 0.68, 0.017, 3.72);
    vanRoot.add(beamMesh);
    trackDisposables.push(beamMesh.geometry);
  });

  // 7. REAR FASCIA: TWIN BARN DOORS, WINDOWS, VERTICAL LED TAIL-LIGHTS, STEP BUMPER
  addPart(new THREE.BoxGeometry(0.018, 1.72, 0.02), claddingDark, 0, 1.38, -2.79);
  [-0.86, 0.86].forEach((hx) => {
    [0.85, 1.85].forEach((hy) => {
      addPart(new THREE.BoxGeometry(0.06, 0.06, 0.05), claddingDark, hx, hy, -2.79);
    });
  });
  [-0.42, 0.42].forEach((wx) => {
    addPart(new THREE.BoxGeometry(0.68, 0.62, 0.03), claddingDark, wx, 1.76, -2.76, 0.08, 0, 0);
    addPart(new THREE.BoxGeometry(0.6, 0.54, 0.04), glassTinted, wx, 1.76, -2.765, 0.08, 0, 0, suspensionBody, false);
  });
  addPart(new THREE.BoxGeometry(0.025, 0.28, 0.02), claddingDark, -0.36, 1.56, -2.78, 0, 0, 0.7);
  addPart(new THREE.BoxGeometry(0.42, 0.055, 0.05), tailLightRed, 0, 2.26, -2.74);

  [-1, 1].forEach((s) => {
    const tx = s * 0.88;
    addPart(new THREE.BoxGeometry(0.16, 0.7, 0.08), claddingDark, tx, 1.04, -2.77);
    addPart(new THREE.BoxGeometry(0.11, 0.36, 0.095), tailLightRed, tx, 1.2, -2.78);
    addPart(new THREE.BoxGeometry(0.11, 0.14, 0.095), amberSignal, tx, 0.94, -2.78);
    addPart(new THREE.BoxGeometry(0.11, 0.11, 0.095), reverseLens, tx, 0.8, -2.78);
  });

  addPart(new THREE.BoxGeometry(1.94, 0.24, 0.22), claddingDark, 0, 0.45, -2.76);
  addPart(new THREE.BoxGeometry(1.24, 0.04, 0.16), alloyMat, 0, 0.58, -2.8);
  addPart(new THREE.CylinderGeometry(0.038, 0.038, 0.34, 12), chromeTrim, -0.58, 0.3, -2.68, Math.PI / 2, 0, 0);
  addPart(new THREE.BoxGeometry(1.78, 0.038, 0.06), graphiteTrimMat, 0, 0.54, -2.84);
  addPart(new THREE.BoxGeometry(0.36, 0.04, 0.04), graphiteTrimMat, 0, 1.38, -2.79);

  // 3D Mounted License Plates ("RB 01") Front & Rear with Dark Bezels & Rear Plate Lamp
  const plateTex = makeCanvasTexture(
    256,
    84,
    (ctx) => {
      ctx.fillStyle = '#FAFAF7';
      ctx.fillRect(0, 0, 256, 84);
      ctx.fillStyle = '#F4C542';
      ctx.fillRect(0, 0, 34, 84);
      ctx.fillStyle = '#111111';
      ctx.fillRect(34, 0, 5, 84);
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 5;
      ctx.strokeRect(2.5, 2.5, 251, 79);
      ctx.fillStyle = '#111111';
      ctx.font = '800 44px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('RB 01', 146, 44);
    },
    true,
    maxAniso
  );
  trackDisposables.push(plateTex);
  const plateMat = new THREE.MeshBasicMaterial({ map: plateTex });
  trackDisposables.push(plateMat);

  // Front Number Plate + Dark Surround
  addPart(new THREE.BoxGeometry(0.60, 0.21, 0.028), claddingDark, 0, 0.47, 2.845, 0, 0, 0, suspensionBody, false);
  const frontPlateMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.54, 0.175), plateMat);
  frontPlateMesh.position.set(0, 0.47, 2.861);
  suspensionBody.add(frontPlateMesh);
  trackDisposables.push(frontPlateMesh.geometry);

  // Rear Number Plate on Left Rear Door + Molded Bracket + Top Illumination Brow
  addPart(new THREE.BoxGeometry(0.66, 0.24, 0.032), claddingDark, -0.38, 0.96, -2.812, 0, 0, 0, suspensionBody, false);
  addPart(new THREE.BoxGeometry(0.46, 0.036, 0.044), graphiteTrimMat, -0.38, 1.095, -2.818, 0, 0, 0, suspensionBody, false);
  addPart(new THREE.BoxGeometry(0.34, 0.014, 0.02), headlightLed, -0.38, 1.074, -2.825, 0, 0, 0, suspensionBody, false);
  const rearPlateMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.60, 0.195), plateMat);
  rearPlateMesh.position.set(-0.38, 0.96, -2.830);
  rearPlateMesh.rotation.y = Math.PI;
  suspensionBody.add(rearPlateMesh);
  trackDisposables.push(rearPlateMesh.geometry);

  // 8. REALISTIC MULTI-PART WHEELS, BRAKE DISCS, CALIPERS & ALLOY RIMS
  const tirePts = [
    new THREE.Vector2(0.24, -0.115),
    new THREE.Vector2(0.35, -0.125),
    new THREE.Vector2(0.39, -0.095),
    new THREE.Vector2(0.395, 0),
    new THREE.Vector2(0.39, 0.095),
    new THREE.Vector2(0.35, 0.125),
    new THREE.Vector2(0.24, 0.115),
  ];
  const tireGeo = new THREE.LatheGeometry(tirePts, 28);
  tireGeo.rotateZ(Math.PI / 2);
  trackDisposables.push(tireGeo);

  const rimDrumGeo = new THREE.CylinderGeometry(0.245, 0.245, 0.22, 24);
  rimDrumGeo.rotateZ(Math.PI / 2);
  const hubGeo = new THREE.CylinderGeometry(0.068, 0.068, 0.24, 16);
  hubGeo.rotateZ(Math.PI / 2);
  const discGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.03, 20);
  discGeo.rotateZ(Math.PI / 2);
  const caliperGeo = new THREE.BoxGeometry(0.06, 0.12, 0.08);
  const spokeGeo = new THREE.BoxGeometry(0.03, 0.44, 0.045);
  const lugGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.23, 8);
  lugGeo.rotateZ(Math.PI / 2);
  const rimRingGeo = new THREE.TorusGeometry(0.238, 0.017, 10, 28);
  rimRingGeo.rotateY(Math.PI / 2);
  trackDisposables.push(rimDrumGeo, hubGeo, discGeo, caliperGeo, spokeGeo, lugGeo, rimRingGeo);

  const wheelSpins: THREE.Group[] = [];
  const frontSteerPivots: THREE.Group[] = [];

  const wheelOffsets: Array<[number, number, boolean]> = [
    [-0.92, 1.72, true],
    [0.92, 1.72, true],
    [-0.92, -1.48, false],
    [0.92, -1.48, false],
  ];

  wheelOffsets.forEach(([wx, wz, isFront]) => {
    const steerPivot = new THREE.Group();
    steerPivot.position.set(wx, 0.395, wz);
    vanRoot.add(steerPivot);

    const disc = new THREE.Mesh(discGeo, chromeTrim);
    disc.position.x = wx > 0 ? -0.05 : 0.05;
    steerPivot.add(disc);

    const caliper = new THREE.Mesh(caliperGeo, brakeCaliperMat);
    caliper.position.set(wx > 0 ? -0.055 : 0.055, 0.08, -0.09);
    steerPivot.add(caliper);

    const spinGroup = new THREE.Group();
    steerPivot.add(spinGroup);

    const tireMesh = new THREE.Mesh(tireGeo, tireRubber);
    if (renderShadows) tireMesh.castShadow = true;
    spinGroup.add(tireMesh);

    const rimDrum = new THREE.Mesh(rimDrumGeo, alloyMat);
    spinGroup.add(rimDrum);

    const hub = new THREE.Mesh(hubGeo, headlightYellowDrl);
    spinGroup.add(hub);

    const rimAccentRing = new THREE.Mesh(rimRingGeo, headlightYellowDrl);
    rimAccentRing.position.x = wx > 0 ? 0.114 : -0.114;
    spinGroup.add(rimAccentRing);

    for (let k = 0; k < 3; k++) {
      const spoke = new THREE.Mesh(spokeGeo, alloyMat);
      spoke.rotation.x = (k * Math.PI) / 3;
      spoke.position.x = wx > 0 ? 0.09 : -0.09;
      spinGroup.add(spoke);
    }
    for (let k = 0; k < 6; k++) {
      const a = (k * Math.PI) / 3;
      const lug = new THREE.Mesh(lugGeo, chromeTrim);
      lug.position.set(wx > 0 ? 0.015 : -0.015, Math.sin(a) * 0.095, Math.cos(a) * 0.095);
      spinGroup.add(lug);
    }

    wheelSpins.push(spinGroup);
    if (isFront) frontSteerPivots.push(steerPivot);
  });

  batchParts(vanRoot, trackDisposables);
  batchParts(introDioramaGroup, trackDisposables);
  scene.add(vanRoot);

  // ---------- Camera Fit & Resize + WebGL Context Guard ----------
  let disposed = false;
  let readyNotified = false;
  let curCamIntro = 0;

  function applyCameraPose(introVal: number) {
    const w = lastWidth || initW;
    const h = lastHeight || initH;
    const isPortrait = w / h < 1.1;
    const easedIntro = introVal * introVal * (3 - 2 * introVal);
    camera.aspect = w / h;
    camera.fov = isPortrait ? 33 : 28.5;

    // Centered showroom camera framing BOTH left/right 3D roads + bus stops + large spinning van,
    // smoothly transitioning into an elevated 3/4 road-driving chase angle so the roof branding is unmistakable.
    const cx = 0 + (-5.25 - 0) * easedIntro;
    const cy = THREE.MathUtils.lerp(5.45, 4.65, easedIntro);
    const distance = Math.max(12.8, 3.6 + 6.4 / (camera.aspect * Math.tan(camera.fov * Math.PI / 360)));
    const cz = THREE.MathUtils.lerp(distance, 8.9, easedIntro);
    const ly = 1.14 + (1.24 - 1.14) * easedIntro;

    camera.position.set(cx, cy, cz);
    camera.lookAt(0, ly, 0);
    camera.updateProjectionMatrix();
  }

  const background = document.createElement('canvas');
  background.className = 'station-background';
  const backgroundContext = background.getContext('2d');
  host.insertBefore(background, renderer.domElement);
  let stationCached = false;

  function drawFrame() {
    if (disposed || !renderer.domElement.width || !renderer.domElement.height) return;
    if (backgroundContext && !stationCached && curCamIntro === 0 && camera.zoom === 1) {
      introDioramaGroup.visible = true;
      vanRoot.visible = contactShadow.visible = false;
      renderer.render(scene, camera);
      background.width = renderer.domElement.width;
      background.height = renderer.domElement.height;
      backgroundContext.drawImage(renderer.domElement, 0, 0);
      vanRoot.visible = contactShadow.visible = true;
      stationCached = true;
    }
    if (stationCached) {
      introDioramaGroup.visible = false;
      const opacity = 1 - THREE.MathUtils.smoothstep(curCamIntro, 0, .43);
      background.style.opacity = opacity.toFixed(3);
      background.style.transform = `scale(${camera.zoom.toFixed(3)})`;
    } else {
      background.style.opacity = '0';
    }
    if (shadowFloor) {
      shadowFloor.visible = false;
      renderer.shadowMap.autoUpdate = false;
    }
    renderer.render(scene, camera);
  }

  let lastWidth = 0;
  let lastHeight = 0;
  function fitCamera() {
    const w = host.clientWidth || initW;
    const h = host.clientHeight || initH;
    stationCached = false;
    if (shadowFloor) {
      shadowFloor.visible = true;
      renderer.shadowMap.needsUpdate = true;
    }
    lastWidth = w;
    lastHeight = h;
    resizeBuffer(w, h);
    applyCameraPose(curCamIntro);
    if (readyNotified && !disposed) {
      drawFrame();
    }
  }
  const onContextLost = (e: Event) => {
    e.preventDefault();
  };
  const onContextRestored = () => {
    fitCamera();
  };
  renderer.domElement.addEventListener('webglcontextlost', onContextLost);
  renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

  const ro = new ResizeObserver(() => {
    if (host.clientWidth !== lastWidth || host.clientHeight !== lastHeight) fitCamera();
  });
  ro.observe(host);
  fitCamera();

  if (renderShadows) {
    renderer.compile(scene, camera);
  }

  // ---------- Smooth 360° Turntable + Scroll Route Kinematics ----------
  let state: VanRenderState = {
    velocity: 0,
    heading: 0,
    parked: true,
    cardSide: 'center',
    doorOpen: false,
    introProgress: 0,
    viewAngle: -.94,
    closeView: false,
  };

  let curVel = 0;
  let prevVel = 0;
  let turntableYaw = -0.94;
  let spinOffset = 0;
  let parkedAngle = -0.94;
  const spinning = () => !reducedMotion && state.rotate && state.introProgress === 0;
  let curYaw = -0.94;
  let curRoll = 0;
  let curPitch = 0;
  let curDoorZ = 0;
  let bouncePhase = 0;
  let lastTime = performance.now();
  let lastRenderTime = -Infinity;
  let targetYaw = curYaw;

  function stepScene(now: number) {
    const dt = Math.min(.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;

    const dampK = reducedMotion ? 1 : 1 - Math.exp(-8 * dt);
    curVel += (state.velocity - curVel) * dampK;
    const accel = (curVel - prevVel) / dt;
    prevVel = curVel;

    const targetIntro = THREE.MathUtils.clamp(state.introProgress ?? 1, 0, 1);
    const camDamp = reducedMotion ? 1 : 1 - Math.exp(-11 * dt);
    const zoom = state.closeView ? 1 + .68 * (1 - targetIntro) : 1;
    if (Math.abs(targetIntro - curCamIntro) > .00001 || Math.abs(camera.zoom - zoom) > .0001) {
      camera.zoom += (zoom - camera.zoom) * camDamp;
      if (Math.abs(camera.zoom - zoom) < .001) camera.zoom = zoom;
      curCamIntro = targetIntro;
      applyCameraPose(curCamIntro);
    }

    // Smoothly clear away 3D side roads, curbs & 3D bus stops as scrolling begins
    const clearFrac = THREE.MathUtils.clamp(curCamIntro * 2.25, 0, 1);
    const easedClear = clearFrac * clearFrac * (3 - 2 * clearFrac);
    const dioramaVis = 1 - easedClear;

    introDioramaGroup.visible = !stationCached && dioramaVis > 0.008;
    if (introDioramaGroup.visible) {
      for (let i = 0; i < dioramaFadeMats.length; i++) {
        const entry = dioramaFadeMats[i];
        entry.mat.opacity = entry.baseOpacity * dioramaVis;
      }
      leftRoadSideGroup.position.x = -easedClear * 2.4;
      leftRoadSideGroup.position.y = -easedClear * 0.45;
      rightRoadSideGroup.position.x = easedClear * 2.4;
      rightRoadSideGroup.position.y = -easedClear * 0.45;
      centerPadGroup.position.y = -easedClear * 0.35;
    }

    const baseRoadYaw = -Math.atan2(5.25, 8.9);
    const isInitialShowcase = targetIntro === 0;
    const driveHeadingYaw = baseRoadYaw + state.heading * .78;
    if (spinning()) spinOffset = (spinOffset + dt * Math.PI / 16) % (Math.PI * 2);
    turntableYaw = (state.viewAngle ?? -.94) + spinOffset;
    if (isInitialShowcase) parkedAngle = turntableYaw;
    const sideAngle = state.cardSide === 'left' ? -.1 : state.cardSide === 'right' ? .1 : 0;
    const roadYaw = targetIntro < 1 ? baseRoadYaw : state.parked ? baseRoadYaw + sideAngle : driveHeadingYaw;
    const blend = THREE.MathUtils.smoothstep(targetIntro, .06, .85);
    targetYaw = parkedAngle + shortestAngleDiff(parkedAngle, roadYaw) * blend;
    const turnRate = targetIntro > 0 && targetIntro < 1 ? 22 : 15;
    curYaw += shortestAngleDiff(curYaw, targetYaw) * (reducedMotion ? 1 : 1 - Math.exp(-turnRate * dt));

    const steerAngle = isInitialShowcase
      ? 0.08
      : THREE.MathUtils.clamp(shortestAngleDiff(curYaw, driveHeadingYaw) * 1.15 + state.heading * 0.28, -0.48, 0.48);
    frontSteerPivots.forEach((p) => {
      p.rotation.y = steerAngle;
    });

    const wheelAngle = (curVel * dt) / (58 * 0.395);
    wheelSpins.forEach((w) => {
      w.rotation.x += wheelAngle;
    });

    bouncePhase += Math.abs(curVel) * dt * 0.045;
    const speedFactor = Math.min(1, Math.abs(curVel) / 160);
    const targetPitch = THREE.MathUtils.clamp(-accel * 0.000032, -0.055, 0.055);
    const targetRoll = THREE.MathUtils.clamp(-state.heading * 0.05, -0.07, 0.07);

    curPitch += (targetPitch - curPitch) * (1 - Math.exp(-10 * dt));
    curRoll += (targetRoll - curRoll) * (1 - Math.exp(-10 * dt));

    vanRoot.rotation.y = curYaw;
    contactShadow.rotation.z = curYaw;
    suspensionBody.position.y = Math.abs(Math.sin(bouncePhase * 2.8)) * 0.015 * speedFactor;
    suspensionBody.rotation.x = curPitch;
    suspensionBody.rotation.z = curRoll;

    const targetDoorZ = state.doorOpen ? -0.92 : 0;
    curDoorZ += (targetDoorZ - curDoorZ) * (reducedMotion ? 1 : 1 - Math.exp(-6 * dt));
    slidingDoorGroup.position.z = curDoorZ;
    slidingDoorGroup.position.x = curDoorZ < -0.02 ? 0.055 : 0;
  }

  let dirty = true;

  return {
    updateState(next) {
      if (state.velocity === next.velocity && state.heading === next.heading && state.parked === next.parked &&
          state.cardSide === next.cardSide && state.doorOpen === next.doorOpen && state.viewAngle === next.viewAngle &&
          state.closeView === next.closeView && state.rotate === next.rotate && state.introProgress === next.introProgress) return;
      state = next;
      dirty = true;
    },
    render(now) {
      if (disposed || document.hidden) return false;
      if (!dirty && !spinning()) return false;
      if (isSoftwareGl && !reducedMotion && now - lastRenderTime < 30) return true;
      lastRenderTime = now;
      stepScene(now);
      drawFrame();
      if (!readyNotified) {
        readyNotified = true;
        onReady?.();
      }
      const zoom = state.closeView ? 1 + .68 * (1 - curCamIntro) : 1;
      dirty = !reducedMotion && (
        Math.abs(curVel - state.velocity) > .5 ||
        Math.abs(shortestAngleDiff(curYaw, targetYaw)) > .001 ||
        Math.abs(camera.zoom - zoom) > .001 ||
        Math.abs(curDoorZ - (state.doorOpen ? -.92 : 0)) > .001 ||
        Math.abs(curRoll - THREE.MathUtils.clamp(-state.heading * .05, -.07, .07)) + Math.abs(curPitch) > .002
      );
      return dirty || Boolean(spinning());
    },
    dispose() {
      disposed = true;
      ro.disconnect();
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      disposeStation();
      envRT.dispose();
      trackDisposables.forEach((d) => d.dispose());
      renderer.dispose();
      renderer.domElement.remove();
      background.remove();
    },
  };
}



