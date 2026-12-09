import {
  BoxGeometry,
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
  ACESFilmicToneMapping,
  WebGLRenderer,
} from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  CARD_H,
  CARD_T,
  CARD_W,
  CELL_MM,
  EMBOSS_DEPTH,
  EMBOSS_SOFT,
  MARK_CELLS,
  MARK_COLS,
  MARK_ROWS,
  PAPER_GRAIN,
  PX_PER_MM,
} from '../model/card';

const TW = CARD_W * PX_PER_MM;
const TH = CARD_H * PX_PER_MM;
const MM = 1 / PX_PER_MM; // 한 픽셀의 크기(mm)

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

/** 마크 높이 0 ~ 1. 칸을 한 장에 다 그린 뒤 한 번에 흐린다 — 칸마다 흐리면 이음매가 파인다 */
function markHeight() {
  const s = CELL_MM * PX_PER_MM;
  const ox = TW / 2 - (MARK_COLS / 2) * s;
  const oy = TH / 2 - (MARK_ROWS / 2) * s;
  const [flat, fg] = canvas(TW, TH);
  fg.fillStyle = '#fff';
  for (const [x, y] of MARK_CELLS) fg.fillRect(ox + x * s, oy + y * s, s, s);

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
 * 앞면은 마크가 솟고(엠보싱), 뒷면은 같은 자리가 꺼진다(음각) — 한 번 눌러 찍은 종이 한 장.
 * 뒷면 텍스처의 u 는 앞면과 반대로 흐르므로 마크를 좌우로 뒤집어 같은 자리에 맞춘다.
 */
function surfaces() {
  const mark = markHeight();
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
 * 블랙 명함 한 장. 자세(돌림 · 기울임 · 뒤집힘)와 빛 방향만 바꿔 주면 된다.
 * 빛은 낮게 스쳐서 얕은 엠보싱이 그림자와 하이라이트로만 드러난다.
 */
export function createCardScene() {
  const renderer = new WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFSoftShadowMap;

  const scene = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const environment = pmrem.fromScene(room, 0.04);
  room.dispose();
  pmrem.dispose();
  scene.environment = environment.texture;
  scene.environmentIntensity = 0.12;

  const camera = new PerspectiveCamera(24, 1, 1, 2000);

  const maps = surfaces();
  const paper = (map: DataTexture) =>
    new MeshPhysicalMaterial({
      color: new Color('#141414'),
      roughness: 0.86,
      sheen: 0.35,
      sheenRoughness: 0.8,
      sheenColor: new Color('#3a3a3a'),
      normalMap: map,
    });
  const front = paper(maps.front);
  const back = paper(maps.back);
  const edge = new MeshPhysicalMaterial({
    color: new Color('#0e0e0e'),
    roughness: 0.95,
    sheen: 0.2,
    sheenColor: new Color('#2a2a2a'),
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

  // 카드 아래로 떨어지는 그림자만 받는 바닥
  const ground = new Mesh(
    new PlaneGeometry(800, 800),
    new ShadowMaterial({ opacity: 0.4 })
  );
  ground.position.z = -14;
  ground.receiveShadow = true;
  scene.add(ground);

  const key = new DirectionalLight('#ffffff', 4.2);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.radius = 6;
  key.shadow.bias = -0.0005;
  Object.assign(key.shadow.camera, {
    left: -80,
    right: 80,
    top: 80,
    bottom: -80,
    near: 1,
    far: 600,
  });
  const fill = new DirectionalLight('#dfe6ff', 0.35);
  fill.position.set(120, -80, 160);
  scene.add(key, key.target, fill);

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
      environment.dispose();
      key.shadow.dispose();
      renderer.dispose();
    },
  };
}

export type CardScene = ReturnType<typeof createCardScene>;
