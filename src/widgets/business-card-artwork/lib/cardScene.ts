import {
  BoxGeometry,
  CanvasTexture,
  Color,
  DataTexture,
  DirectionalLight,
  Group,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  MeshPhysicalMaterial,
  PCFSoftShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  RGBAFormat,
  Scene,
  ShadowMaterial,
  SRGBColorSpace,
  ACESFilmicToneMapping,
  WebGLRenderer,
} from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  CARD_H,
  CARD_T,
  CARD_W,
  CONTACTS,
  EMBOSS_DEPTH,
  EMBOSS_SOFT,
  FONT_KR_URL,
  FONT_URL,
  INK_COLOR,
  LABEL,
  NAME_LINES,
  PAPER_COLOR,
  PAPER_GRAIN,
  PX_PER_MM,
  TEXT,
  WORDMARK,
  WORDMARK_SIZE,
} from '../model/card';

const TW = CARD_W * PX_PER_MM;
const TH = CARD_H * PX_PER_MM;
const MM = 1 / PX_PER_MM; // 한 픽셀의 크기(mm)

/** 텍스처에 쓸 글꼴 — 사이트 글꼴과 섞이지 않게 이 장면만의 이름으로 올린다 */
const FAMILY = 'legacy Card';
const FAMILY_KR = 'legacy Card KR';
let fontsReady: Promise<void> | null = null;
function loadFonts() {
  fontsReady ??= Promise.all([
    new FontFace(FAMILY, `url(${FONT_URL})`).load(),
    new FontFace(FAMILY_KR, `url(${FONT_KR_URL})`).load(),
  ]).then(faces => {
    for (const face of faces) document.fonts.add(face);
  });
  return fontsReady;
}
/** 글꼴 크기(mm) → 캔버스 font. 한글은 legacy Sans 에 없으니 KR 로 넘어간다 */
const font = (mm: number) => `${mm * PX_PER_MM}px "${FAMILY}", "${FAMILY_KR}"`;

/** 늘 같은 종이 결이 나오도록 씨앗이 정해진 난수 */
function random(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function canvas(width: number, height: number) {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  return [c, c.getContext('2d', { willReadFrequently: true })!] as const;
}

/** 종이 결 — 굵게 번진 결 위에 고운 결. 값은 대략 −0.5 ~ 0.5 */
function paperGrain(seed: number) {
  const next = random(seed);
  const [small, sg] = canvas(TW / 5, TH / 5);
  const noise = sg.createImageData(small.width, small.height);
  for (let i = 0; i < noise.data.length; i += 4) {
    const v = next() * 255;
    noise.data[i] = noise.data[i + 1] = noise.data[i + 2] = v;
    noise.data[i + 3] = 255;
  }
  sg.putImageData(noise, 0, 0);
  const [, g] = canvas(TW, TH);
  g.filter = 'blur(2px)';
  g.drawImage(small, 0, 0, TW, TH);
  const data = g.getImageData(0, 0, TW, TH).data;
  const grain = new Float32Array(TW * TH);
  for (let i = 0; i < grain.length; i++)
    grain[i] = (data[i * 4] / 255 - 0.5) * 0.7 + (next() - 0.5) * 0.3;
  return grain;
}

/** 글자 높이 0 ~ 1 — x높이 띠가 명함 가운데. 한 장에 쓴 뒤 한 번에 흐려 어깨를 만든다 */
function wordmarkHeight() {
  const [flat, fg] = canvas(TW, TH);
  fg.fillStyle = '#fff';
  fg.font = font(WORDMARK_SIZE);
  fg.textAlign = 'center';
  fg.textBaseline = 'alphabetic';
  fg.fillText(
    WORDMARK,
    TW / 2,
    (CARD_H / 2 + WORDMARK_SIZE * 0.25) * PX_PER_MM
  );

  const [, g] = canvas(TW, TH);
  g.fillStyle = '#000';
  g.fillRect(0, 0, TW, TH);
  g.filter = `blur(${(EMBOSS_SOFT * PX_PER_MM) / 2}px)`;
  g.drawImage(flat, 0, 0);
  const data = g.getImageData(0, 0, TW, TH).data;
  const height = new Float32Array(TW * TH);
  for (let i = 0; i < height.length; i++) height[i] = data[i * 4] / 255;
  return height;
}

/**
 * 뒷면 인쇄 — 종이색 바탕에 검정 Thin.
 * 이름은 오른쪽 위(가장 긴 줄이 오른쪽 여백에서 끝남), 연락처는 왼쪽 아래.
 * 줄 상자는 CSS 와 같게: 반행간 = (줄 간격 − 1.35 × 글자) / 2, 기준선 = 위 + 반행간 + 글자.
 * 뒷면 u 는 뒤에서 볼 때 왼→오라 그대로 쓰면 바로 읽힌다.
 */
function inkTexture() {
  const [c, g] = canvas(TW, TH);
  const P = PX_PER_MM;
  g.fillStyle = PAPER_COLOR;
  g.fillRect(0, 0, TW, TH);
  g.fillStyle = INK_COLOR;
  g.font = font(TEXT.size);
  g.textBaseline = 'alphabetic';
  const baseline = (top: number) =>
    (top + (TEXT.line - 1.35 * TEXT.size) / 2 + TEXT.size) * P;

  const widest = Math.max(...NAME_LINES.map(l => g.measureText(l).width));
  const nameX = (CARD_W - TEXT.margin) * P - widest;
  NAME_LINES.forEach((line, i) =>
    g.fillText(line, nameX, baseline(TEXT.margin + i * TEXT.line))
  );

  const top = CARD_H - TEXT.margin - CONTACTS.length * TEXT.line;
  CONTACTS.forEach(([label, value], i) => {
    const y = baseline(top + i * TEXT.line);
    g.textAlign = 'center';
    g.fillText(label, (TEXT.margin + LABEL.slot / 2) * P, y);
    g.textAlign = 'left';
    g.fillText('.', (TEXT.margin + LABEL.slot + LABEL.dot) * P, y);
    g.fillText(value, (TEXT.margin + LABEL.value) * P, y);
  });

  const texture = new CanvasTexture(c);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** 높이(mm) → 탄젠트 공간 노멀맵 */
function normalMap(height: Float32Array) {
  const out = new Uint8Array(TW * TH * 4);
  for (let y = 0; y < TH; y++) {
    const up = Math.max(y - 1, 0) * TW;
    const down = Math.min(y + 1, TH - 1) * TW;
    for (let x = 0; x < TW; x++) {
      const row = y * TW;
      const dx =
        height[row + Math.min(x + 1, TW - 1)] -
        height[row + Math.max(x - 1, 0)];
      const dy = height[down + x] - height[up + x];
      // 캔버스 y 는 아래로, 텍스처 v 는 위로 — flipY 로 올리므로 dy 부호가 바뀐다
      const nx = -dx / (2 * MM);
      const ny = dy / (2 * MM);
      const k = 1 / Math.hypot(nx, ny, 1);
      const o = (row + x) * 4;
      out[o] = (nx * k * 0.5 + 0.5) * 255;
      out[o + 1] = (ny * k * 0.5 + 0.5) * 255;
      out[o + 2] = (k * 0.5 + 0.5) * 255;
      out[o + 3] = 255;
    }
  }
  const texture = new DataTexture(out, TW, TH, RGBAFormat);
  texture.flipY = true;
  texture.generateMipmaps = true;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return texture;
}

/**
 * 앞면은 글자가 솟고(엠보싱), 뒷면은 같은 자리가 꺼진다(음각) — 한 번 눌러 찍은 종이 한 장.
 * 뒷면 텍스처의 u 는 앞면과 반대로 흐르므로 글자를 좌우로 뒤집어 같은 자리에 맞춘다(뒤에서 보면 거울 글자).
 */
function surfaces() {
  const mark = wordmarkHeight();
  const frontGrain = paperGrain(11);
  const backGrain = paperGrain(23);
  const front = new Float32Array(TW * TH);
  const back = new Float32Array(TW * TH);
  for (let y = 0; y < TH; y++)
    for (let x = 0; x < TW; x++) {
      const i = y * TW + x;
      front[i] = mark[i] * EMBOSS_DEPTH + frontGrain[i] * PAPER_GRAIN;
      back[i] =
        -mark[y * TW + (TW - 1 - x)] * EMBOSS_DEPTH +
        backGrain[i] * PAPER_GRAIN;
    }
  return { front: normalMap(front), back: normalMap(back) };
}

/**
 * 흰 명함 한 장. 자세(돌림 · 기울임 · 뒤집힘)와 빛 방향만 바꿔 주면 된다.
 * 빛은 낮게 스쳐서 얕은 엠보싱이 그림자와 하이라이트로만 드러난다.
 * 텍스처에 글꼴이 필요해서 글꼴을 먼저 불러온다.
 */
export async function createCardScene() {
  await loadFonts();
  const renderer = new WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = ACESFilmicToneMapping;
  // 흰 종이가 회색으로 가라앉지 않게 노출을 조금 올린다
  renderer.toneMappingExposure = 1.2;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFSoftShadowMap;

  const scene = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const environment = pmrem.fromScene(room, 0.04);
  room.dispose();
  pmrem.dispose();
  scene.environment = environment.texture;
  scene.environmentIntensity = 0.3;

  const camera = new PerspectiveCamera(24, 1, 1, 2000);

  const maps = surfaces();
  const ink = inkTexture();
  // 뒷면은 인쇄가 구운 색 지도(종이색 포함)를 쓰므로 바탕색은 흰색 — 앞면과 같은 종이색이 된다
  const paper = (normalMap: DataTexture, map: CanvasTexture | null) =>
    new MeshPhysicalMaterial({
      color: new Color(map ? '#ffffff' : PAPER_COLOR),
      map,
      roughness: 0.9,
      sheen: 0.25,
      sheenRoughness: 0.8,
      sheenColor: new Color('#ffffff'),
      normalMap,
    });
  const front = paper(maps.front, null);
  const back = paper(maps.back, ink);
  const edge = new MeshPhysicalMaterial({
    color: new Color('#e4e4df'),
    roughness: 0.95,
  });
  // BoxGeometry 면 순서: +x, −x, +y, −y, +z(앞), −z(뒤)
  const card = new Mesh(new BoxGeometry(CARD_W, CARD_H, CARD_T), [
    edge,
    edge,
    edge,
    edge,
    front,
    back,
  ]);
  card.castShadow = true;
  const pose = new Group();
  pose.add(card);
  scene.add(pose);

  // 그림자만 받는 바닥. 카드 반대각선(≈ 51.5 mm)보다 멀리 둬서 어떻게 돌려도 카드를 뚫지 않는다
  // — 가까이 두면 돌린 카드 일부가 바닥 뒤로 넘어가 사선 그늘이 생긴다.
  const ground = new Mesh(
    new PlaneGeometry(1200, 1200),
    new ShadowMaterial({ opacity: 0.22 })
  );
  ground.position.z = -60;
  ground.receiveShadow = true;
  scene.add(ground);

  // 낮게 스치는 빛 — 엠보싱만 드러내고 그림자는 만들지 않는다
  const key = new DirectionalLight('#ffffff', 2.6);
  // 그림자 전용 빛 — 거의 정면에서 약하게, 카드 그림자를 바로 뒤 바닥에 부드럽게 떨군다
  const caster = new DirectionalLight('#ffffff', 0.2);
  caster.position.set(30, -50, 300);
  caster.castShadow = true;
  caster.shadow.mapSize.set(1024, 1024);
  caster.shadow.radius = 10;
  caster.shadow.bias = -0.0005;
  Object.assign(caster.shadow.camera, {
    left: -110,
    right: 110,
    top: 110,
    bottom: -110,
    near: 1,
    far: 800,
  });
  const fill = new DirectionalLight('#eef2ff', 0.25);
  fill.position.set(120, -80, 160);
  scene.add(key, key.target, caster, caster.target, fill);

  return {
    canvas: renderer.domElement,

    /** 카드 폭의 1.9배, 높이의 2.6배 중 더 큰 쪽이 화면에 들어오게 */
    resize(width: number, height: number) {
      renderer.setSize(width, height, false);
      camera.aspect = width / Math.max(height, 1);
      const fit = Math.max((CARD_W * 1.9) / camera.aspect, CARD_H * 2.6);
      camera.position.set(
        0,
        0,
        fit / (2 * Math.tan(((camera.fov / 2) * Math.PI) / 180))
      );
      camera.updateProjectionMatrix();
    },

    /** yaw · pitch 는 라디안, flip 은 0(앞) ~ 1(뒤) — 뒤집기는 카드 자체 축이라 기울기는 그대로다 */
    setPose(yaw: number, pitch: number, flip: number) {
      pose.rotation.set(-pitch, yaw, 0, 'YXZ');
      card.rotation.y = flip * Math.PI;
    },

    /** 빛이 오는 쪽 — 화면 기준 −1 ~ 1. 카드 면을 낮게 스치도록 높이는 낮다 */
    setLight(x: number, y: number) {
      key.position.set(x * 200, y * 200, 55);
    },

    render() {
      renderer.render(scene, camera);
    },

    dispose() {
      card.geometry.dispose();
      ground.geometry.dispose();
      (ground.material as ShadowMaterial).dispose();
      for (const material of [front, back, edge]) material.dispose();
      maps.front.dispose();
      maps.back.dispose();
      ink.dispose();
      environment.dispose();
      caster.shadow.dispose();
      renderer.dispose();
    },
  };
}

export type CardScene = Awaited<ReturnType<typeof createCardScene>>;
