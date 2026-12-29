import {
  BoxGeometry, BufferGeometry, CircleGeometry, Color, CylinderGeometry, DirectionalLight, DoubleSide,
  ExtrudeGeometry, Float32BufferAttribute, Fog, Group, HemisphereLight,
  Mesh, MeshBasicMaterial, MeshStandardMaterial, NeutralToneMapping, PCFShadowMap, PerspectiveCamera, Plane,
  PlaneGeometry, PMREMGenerator, Raycaster, Scene, Shape, ShapeGeometry, TOUCH, TorusGeometry, Vector2, Vector3,
  WebGLRenderer, Path, type Material, type Object3D, type Texture,
} from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { MODULE_COLORS } from '../lib/motorhomeLayout.mjs';
import {
  applyWorldUVs, createFinishMaterial, edgeShadowTexture, skyTexture, softShadowTexture, stripesDecalTexture,
  textDecalTexture, type Finish,
} from './motorhomeModelLook';

type ModuleKind = keyof typeof MODULE_COLORS;
type ViewMode = 'exterior' | 'roof' | 'wall';
type Side = 'left' | 'right';
type ClipGroup = 'cell' | 'cab' | false;

interface Exterior {
  length: number; width: number; height: number; cab_length: number; cell_length: number;
  cab_width: number; cab_height: number; front_axle: number; wheelbase: number; wheel_radius: number;
  skirt_bottom: number; cell_bottom: number; stripe?: { bottom: number; top: number; color?: string; pinstripe?: { color: string; height: number } };
  alcove_bottom: number; alcove_bottom_front: number; alcove_front: number;
  floor_height: number; wall_thickness: number; roof_thickness: number; interior_height: number;
  cab_floor: number; dashboard: number;
  alcove_style?: 'rounded' | 'raked';
  colors?: { cab?: string; cell?: string; trim?: string };
  cab_profile?: {
    body_bottom?: number;
    nose?: [number, number][];
    shield_base?: [number, number];
    shield_top?: [number, number];
    windows?: [number, number][][];
    door_lines?: number[];
    bumper?: { bottom: number; top: number };
    lights?: number;
    handle_height?: number;
    step_height?: number;
  };
}
interface Interior { length: number; width: number; height: number; originX: number; alcoveFloor: number }
interface Opening { kind: 'window' | 'door' | 'hatch' | 'vent' | 'lock' | 'cap' | 'socket' | 'marker_light'; side: Side | 'rear'; along: number; bottom: number; width: number; height: number; curtains?: boolean; corner_radius?: number }
interface Fixture { kind: 'solar_panel' | 'roof_vent' | 'awning' | 'ladder' | 'curtain' | 'ceiling_light' | 'roof_bar' | 'chimney' | 'antenna_base' | 'deflector'; x: number; y: number; z: number; length: number; width: number; height: number }
interface Decal { sides: Array<Side | 'front' | 'rear'>; along: number; bottom: number; width: number; height: number; color: string; text?: string }
interface LayoutModule {
  module_id: string; kind: ModuleKind; x: number; y: number; z: number;
  length: number; width: number; height: number;
  backrest?: 'front' | 'rear' | 'left' | 'right';
  facing?: 'front' | 'rear';
  corner?: 'front-left' | 'front-right' | 'rear-left' | 'rear-right';
  door?: { side: 'front' | 'rear' | 'left' | 'right'; offset: number; width: number };
}
export interface ModelData {
  exterior: Exterior; interior: Interior; openings: Opening[]; fixtures: Fixture[]; decals: Decal[];
  layouts: { layout_id: string; modules: LayoutModule[] }[];
}
interface BoxOptions { pick?: boolean; round?: number }
const WALL_DETAILS = new Set<Opening['kind']>(['lock', 'cap', 'socket', 'marker_light']);

/** Retângulo de cantos arredondados de (x, y) a (x + width, y + height). */
function roundedRect(width: number, height: number, radius: number, x = 0, y = 0) {
  const r = Math.min(radius, width / 2, height / 2);
  const shape = new Shape();
  shape.moveTo(x + r, y);
  shape.lineTo(x + width - r, y);
  shape.quadraticCurveTo(x + width, y, x + width, y + r);
  shape.lineTo(x + width, y + height - r);
  shape.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  shape.lineTo(x + r, y + height);
  shape.quadraticCurveTo(x, y + height, x, y + height - r);
  shape.lineTo(x, y + r);
  shape.quadraticCurveTo(x, y, x + r, y);
  return shape;
}

const COLORS = {
  background: '#f5f2ed',
  ground: '#e7e1da',
  cell: '#efe9d8',
  cab: '#f7f7f5',
  trim: '#5f6a70',
  bumper: '#6a7479',
  bumperLow: '#566066',
  glass: '#6f8796',
  window: '#3c4a54',
  frame: '#8b8f92',
  panel: '#e3dccb',
  tire: '#2b2b2b',
  rim: '#a3a6a8',
  hub: '#7d8184',
  light: '#e8eef2',
  indicator: '#e2923a',
  tail: '#b8382c',
  floor: '#b98a5c',
  cabFloor: '#3a3d40',
  dashboard: '#3b3f43',
  solar: '#1f2a36',
  awning: '#d9d6cf',
  wood: '#c8a16a',
  doorPanel: '#b4b8a7',
  cushion: '#ddd3c2',
  backrest: '#c9bda7',
  seatFabric: '#8e9298',
  fridge: '#a9844f',
  hob: '#2f2f30',
  steel: '#b9bcbe',
  bathroomCabinet: '#8f979c',
  wallLining: '#efe6d4',
};
const HIGHLIGHT = new Color('#00afef');

/** Acabamento principal de cada tipo de móvel. */
const KIND_FINISH: Record<ModuleKind, Finish> = {
  bed: 'fabric',
  seat: 'fabric',
  table: 'laminate',
  kitchen: 'wood',
  cabinet: 'wood',
  bathroom: 'plastic',
  appliance: 'plastic',
  toilet: 'ceramic',
  washbasin: 'ceramic',
  shower_tray: 'plastic',
  cab_seat: 'fabric',
  mirror: 'mirror',
  partition: 'wood',
};

/** Raio dos cantos arredondados, em metros, por acabamento. */
const ROUNDING: Partial<Record<Finish, number>> = {
  fabric: 0.035,
  wood: 0.008,
  laminate: 0.008,
  plastic: 0.012,
  ceramic: 0.03,
};

const CAMERA_PRESETS: Record<ViewMode, { position: [number, number, number]; target: [number, number, number] }> = {
  exterior: { position: [-6.2, 3.4, 6.4], target: [0, 1.4, 0] },
  roof: { position: [-1.2, 9.4, 4.2], target: [0.4, 0.9, 0] },
  wall: { position: [0.6, 2.6, -7.4], target: [0.2, 1.4, 0] },
};

export async function mountModel(root: HTMLElement, host: HTMLElement, data: ModelData) {
  const renderer = new WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.localClippingEnabled = true;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  // Mapeamento de tons neutro: cores naturais sem estourar as luzes nem alterar a paleta.
  renderer.toneMapping = NeutralToneMapping;
  renderer.toneMappingExposure = 1;
  host.append(renderer.domElement);

  const scene = new Scene();
  scene.background = skyTexture();
  scene.fog = new Fog('#efeeea', 16, 34);
  // Iluminação de estúdio para reflexos realistas em pintura, vidros e metais.
  const pmrem = new PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.75;
  pmrem.dispose();
  scene.add(new HemisphereLight(0xffffff, 0xb9b2a6, 0.8));
  const sun = new DirectionalLight(0xfff4e6, 2.4);
  sun.position.set(-4, 8, 5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 1, far: 25 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  sun.shadow.radius = 4;
  scene.add(sun);

  const camera = new PerspectiveCamera(35, 1, 0.1, 100);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.maxPolarAngle = Math.PI / 2 - 0.03;
  controls.minDistance = 2;
  controls.maxDistance = 16;
  controls.enableZoom = false;
  controls.touches = { ONE: TOUCH.ROTATE, TWO: TOUCH.DOLLY_ROTATE };
  // Um dedo na vertical continua rolando a página; na horizontal, gira o modelo.
  renderer.domElement.style.touchAction = 'pan-y';
  controls.listenToKeyEvents(host);
  const enableZoom = () => { controls.enableZoom = true; };
  host.addEventListener('focus', enableZoom);
  renderer.domElement.addEventListener('pointerdown', enableZoom);
  host.addEventListener('mouseleave', () => { controls.enableZoom = false; });

  const builder = new ModelBuilder(data);
  scene.add(builder.root);

  let mode: ViewMode = 'exterior';
  let layoutId = data.layouts[0].layout_id;
  builder.showLayout(layoutId);

  let frame = 0;
  const render = () => {
    frame = 0;
    const moving = controls.update();
    if (mode === 'wall') builder.setTransparentSide(camera.position.z >= 0 ? 'left' : 'right');
    renderer.render(scene, camera);
    if (moving) requestRender();
  };
  const requestRender = () => { if (!frame) frame = requestAnimationFrame(render); };
  controls.addEventListener('change', requestRender);

  const applyPreset = () => {
    const preset = CAMERA_PRESETS[mode];
    camera.position.set(...preset.position);
    controls.target.set(...preset.target);
    controls.update();
    requestRender();
  };

  const resize = () => {
    const { clientWidth, clientHeight } = host;
    if (!clientWidth || !clientHeight) return;
    renderer.setSize(clientWidth, clientHeight, false);
    camera.aspect = clientWidth / clientHeight;
    camera.updateProjectionMatrix();
    requestRender();
  };
  new ResizeObserver(resize).observe(host);
  resize();
  applyPreset();

  const info = root.querySelector<HTMLElement>('[data-model-info]');
  const infoBody = root.querySelector<HTMLElement>('[data-model-info-body]');
  const legendButtons = [...root.querySelectorAll<HTMLButtonElement>('[data-module-select]')];
  const select = (moduleId?: string) => {
    builder.highlight(layoutId, moduleId);
    let selected: HTMLButtonElement | undefined;
    for (const button of legendButtons) {
      const active = button.dataset.layout === layoutId && button.dataset.moduleSelect === moduleId;
      button.setAttribute('aria-pressed', String(active));
      if (active) selected = button;
    }
    if (info && infoBody) {
      infoBody.replaceChildren(...[...(selected?.querySelectorAll('[data-module-text]') ?? [])].map((node) => node.cloneNode(true)));
      info.hidden = !selected;
    }
    requestRender();
  };
  for (const button of legendButtons) {
    button.disabled = false;
    button.addEventListener('click', () => {
      select(button.getAttribute('aria-pressed') === 'true' ? undefined : button.dataset.moduleSelect);
    });
  }
  root.querySelector('[data-model-info-close]')?.addEventListener('click', () => select(undefined));

  const raycaster = new Raycaster();
  let pointerStart: { x: number; y: number } | undefined;
  renderer.domElement.addEventListener('pointerdown', (event) => { pointerStart = { x: event.clientX, y: event.clientY }; });
  renderer.domElement.addEventListener('pointerup', (event) => {
    if (!pointerStart || event.button !== 0) return;
    const moved = Math.hypot(event.clientX - pointerStart.x, event.clientY - pointerStart.y);
    pointerStart = undefined;
    if (moved > 5) return;
    const rect = renderer.domElement.getBoundingClientRect();
    raycaster.setFromCamera(new Vector2(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -((event.clientY - rect.top) / rect.height) * 2 + 1,
    ), camera);
    select(builder.pick(raycaster));
  });

  // "Sem teto" e "Parede transparente" são independentes e podem ficar ativos juntos; "Exterior" desliga os dois.
  const view = { roof: false, wall: false };
  const viewButtons = [...root.querySelectorAll<HTMLButtonElement>('[data-model-view]')];
  for (const button of viewButtons) {
    button.addEventListener('click', () => {
      const clicked = button.dataset.modelView as ViewMode;
      if (clicked === 'exterior') {
        view.roof = false;
        view.wall = false;
      } else {
        view[clicked] = !view[clicked];
      }
      mode = view.wall ? 'wall' : view.roof ? 'roof' : 'exterior';
      const turnedOn = clicked !== 'exterior' && view[clicked];
      for (const other of viewButtons) {
        const name = other.dataset.modelView as ViewMode;
        other.setAttribute('aria-pressed', String(name === 'exterior' ? !view.roof && !view.wall : view[name]));
      }
      builder.setMode(view);
      // Ao ligar um modo, a câmera vai para a vista mais útil dele; ao desligar, mantém a vista atual.
      if (clicked === 'exterior' || turnedOn) {
        if (turnedOn) mode = clicked;
        applyPreset();
        mode = view.wall ? 'wall' : view.roof ? 'roof' : 'exterior';
      } else {
        requestRender();
      }
    });
  }
  root.querySelector<HTMLButtonElement>('[data-model-reset]')?.addEventListener('click', applyPreset);

  const layoutSelect = root.querySelector<HTMLSelectElement>('[data-model-layout]');
  layoutSelect?.addEventListener('change', () => {
    layoutId = layoutSelect.value;
    builder.showLayout(layoutId);
    for (const legend of root.querySelectorAll<HTMLElement>('[data-model-legend]')) {
      legend.hidden = legend.dataset.modelLegend !== layoutId;
    }
    select(undefined);
  });
}

class ModelBuilder {
  readonly root = new Group();
  private readonly data: ModelData;
  private readonly cuts: Record<'cell' | 'cab', Plane>;
  private readonly clipped: Record<'cell' | 'cab', Material[]> = { cell: [], cab: [] };
  private readonly sides: Record<Side, Material[]> = { left: [], right: [] };
  private readonly layoutGroups = new Map<string, Group>();
  private readonly moduleMaterials = new Map<string, MeshStandardMaterial[]>();
  private readonly pickables: Mesh[] = [];
  private currentModule: { key: string; materials: MeshStandardMaterial[] } | undefined;
  private collecting: MeshStandardMaterial[] | undefined;
  private collectingId: string | undefined;

  constructor(data: ModelData) {
    this.data = data;
    const { exterior } = data;
    // Cortes horizontais: na célula, pouco abaixo dos armários superiores; na cabine, acima dos bancos.
    this.cuts = {
      cell: new Plane(new Vector3(0, -1, 0), exterior.floor_height + cellCutHeight(data)),
      cab: new Plane(new Vector3(0, -1, 0), exterior.cab_height - 0.2),
    };

    this.buildGround();
    this.buildCab();
    this.buildCell();
    this.buildOpenings();
    this.buildFixtures();
    this.buildDecals();
    for (const layout of data.layouts) {
      const group = new Group();
      group.visible = false;
      for (const module of layout.modules) this.buildModule(group, layout.layout_id, module);
      this.layoutGroups.set(layout.layout_id, group);
      this.root.add(group);
    }
    this.setMode({ roof: false, wall: false });
  }

  showLayout(layoutId: string) {
    for (const [id, group] of this.layoutGroups) group.visible = id === layoutId;
  }

  setMode(view: { roof: boolean; wall: boolean }) {
    for (const key of ['cell', 'cab'] as const) {
      for (const material of this.clipped[key]) material.clippingPlanes = view.roof ? [this.cuts[key]] : [];
    }
    this.setTransparentSide(view.wall ? 'right' : undefined);
  }

  setTransparentSide(side: Side | undefined) {
    for (const key of ['left', 'right'] as const) {
      const faded = key === side;
      for (const material of this.sides[key]) {
        const base = material.userData.baseOpacity ?? 1;
        const opacity = faded ? Math.min(0.12, base) : base;
        if (material.opacity === opacity) continue;
        material.opacity = opacity;
        material.transparent = opacity < 1;
        material.depthWrite = opacity === 1;
        material.needsUpdate = true;
      }
    }
  }

  highlight(layoutId: string, moduleId: string | undefined) {
    for (const material of this.currentModule?.materials ?? []) material.emissive.copy(material.userData.baseEmissive ?? new Color(0, 0, 0));
    const key = `${layoutId}:${moduleId}`;
    const materials = moduleId ? this.moduleMaterials.get(key) ?? [] : [];
    for (const material of materials) material.emissive.copy(HIGHLIGHT).multiplyScalar(0.45);
    this.currentModule = moduleId ? { key, materials } : undefined;
  }

  /** Devolve o módulo visível mais próximo sob o cursor, ignorando superfícies cortadas ou translúcidas. */
  pick(raycaster: Raycaster): string | undefined {
    for (const hit of raycaster.intersectObjects(this.pickables, false)) {
      if (!isShown(hit.object)) continue;
      const mesh = hit.object as Mesh;
      const material = Array.isArray(mesh.material) ? mesh.material[hit.face?.materialIndex ?? 0] : mesh.material;
      if (!material.visible || material.opacity < 0.5) continue;
      if (material.clippingPlanes?.some((plane) => plane.distanceToPoint(hit.point) < 0)) continue;
      return mesh.userData.moduleId;
    }
    return undefined;
  }

  // Converte coordenadas externas (x da frente, y do lado esquerdo, h do solo) para a cena.
  private point(x: number, h: number, y: number) {
    const { length, width } = this.data.exterior;
    return new Vector3(x - length / 2, h, width / 2 - y);
  }

  private material(color: string, options: { clip?: ClipGroup; side?: Side; double?: boolean; opacity?: number; finish?: Finish } = {}) {
    const opacity = options.opacity ?? 1;
    const material = createFinishMaterial(color, options.finish ?? 'plain', { opacity, double: options.double ?? false });
    material.userData.baseOpacity = opacity;
    const clip = options.clip ?? 'cell';
    if (clip) {
      material.clipShadows = true;
      this.clipped[clip].push(material);
    }
    if (options.side) this.sides[options.side].push(material);
    this.collecting?.push(material);
    return material;
  }

  private addMesh(parent: Object3D, geometry: BufferGeometry, material: Material | Material[], options: BoxOptions = {}) {
    const mesh = new Mesh(geometry, material);
    const materials = Array.isArray(material) ? material : [material];
    const textured = materials.find((item) => (item as MeshStandardMaterial).map);
    if (textured) applyWorldUVs(geometry, textured.userData.textureScale ?? 1);
    const opaque = materials.every((item) => item.opacity === 1);
    mesh.castShadow = opaque;
    mesh.receiveShadow = opaque;
    parent.add(mesh);
    if (options.pick !== false) {
      if (this.collectingId) mesh.userData.moduleId = this.collectingId;
      this.pickables.push(mesh);
    }
    return mesh;
  }

  /** Caixa em coordenadas externas: x a partir da frente, y a partir da esquerda, h a partir do solo. */
  private box(parent: Object3D, material: Material, x: number, y: number, h: number, length: number, width: number, height: number, options: BoxOptions = {}) {
    const radius = Math.min(options.round ?? 0, length / 2 - 0.001, width / 2 - 0.001, height / 2 - 0.001);
    const geometry = radius > 0.003 ? new RoundedBoxGeometry(length, height, width, 3, radius) : new BoxGeometry(length, height, width);
    const mesh = this.addMesh(parent, geometry, material, options);
    mesh.position.copy(this.point(x + length / 2, h + height / 2, y + width / 2));
    return mesh;
  }

  /** Caixa em coordenadas internas da célula (x da parede frontal, y da parede esquerda, z do piso). */
  private interiorBox(parent: Object3D, material: Material, x: number, y: number, z: number, length: number, width: number, height: number, options: BoxOptions = {}) {
    const e = this.data.exterior;
    return this.box(parent, material, this.data.interior.originX + x, e.wall_thickness + y, e.floor_height + z, length, width, height, options);
  }

  /** Placa inclinada entre dois pontos do perfil (x, h), centrada em y e com espessura para fora. */
  private slab(material: Material, from: [number, number], to: [number, number], y: number, width: number, thickness: number, options: BoxOptions = {}) {
    const [dx, dh] = [to[0] - from[0], to[1] - from[1]];
    const mesh = this.addMesh(this.root, new BoxGeometry(Math.hypot(dx, dh), thickness, width), material, options);
    mesh.position.copy(this.point((from[0] + to[0]) / 2, (from[1] + to[1]) / 2, y));
    mesh.rotation.z = Math.atan2(dh, dx);
    mesh.translateY(thickness / 2);
    return mesh;
  }

  private extrude(shape: Shape, depth: number, material: Material | Material[], bevel = 0) {
    const { length } = this.data.exterior;
    const geometry = new ExtrudeGeometry(shape, {
      depth: depth - 2 * bevel,
      bevelEnabled: bevel > 0,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelOffset: -bevel,
      bevelSegments: 3,
      curveSegments: 16,
    });
    geometry.translate(-length / 2, 0, -(depth - 2 * bevel) / 2);
    return this.addMesh(this.root, geometry, material);
  }

  private buildGround() {
    const groundMaterial = createFinishMaterial('#ffffff', 'ground', { opacity: 1, double: false });
    const geometry = new CircleGeometry(30, 96);
    applyWorldUVs(geometry, groundMaterial.userData.textureScale);
    const ground = new Mesh(geometry, groundMaterial);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.root.add(ground);
    // Sombra de contato sob o veículo: escurece o chão onde as rodas e a carroceria encostam.
    const e = this.data.exterior;
    this.root.add(this.shadowPlane(e.length + 0.5, e.width + 0.4, 0.55, new Vector3(0, 0.004, 0)));
  }

  /** Plano horizontal com sombra suave, para simular oclusão ambiente sob peças apoiadas. */
  private shadowPlane(length: number, width: number, opacity: number, center: Vector3, texture: Texture = softShadowTexture()) {
    const plane = new Mesh(
      new PlaneGeometry(length, width),
      new MeshBasicMaterial({ color: 0x1d1a16, map: texture, transparent: true, opacity, depthWrite: false }),
    );
    plane.rotation.x = -Math.PI / 2;
    plane.position.copy(center);
    plane.renderOrder = 1;
    return plane;
  }

  /** Perfil da cabine: valores do YAML (`cab_profile`) com o Ducato 1994–2002 como padrão. */
  private cabProfile() {
    const e = this.data.exterior;
    const p = e.cab_profile ?? {};
    const shieldBase = p.shield_base ?? [0.64, 1.36];
    const shieldTop = p.shield_top ?? [1.19, 1.96];
    const shieldAt = (x: number) => shieldBase[1] + (x - shieldBase[0]) * (shieldTop[1] - shieldBase[1]) / (shieldTop[0] - shieldBase[0]);
    const dashTop = shieldAt(shieldBase[0] + 0.16);
    const dash = e.dashboard;
    const bodyBottom = p.body_bottom ?? e.wheel_radius;
    return {
      bodyBottom,
      nose: p.nose ?? [[0.03, bodyBottom], [0, 0.76], [0.03, 1.08], [0.14, 1.21]],
      shieldBase,
      shieldTop,
      shieldAt,
      dashTop,
      windows: p.windows ?? [
        [[0.82, dashTop + 0.01], [dash, dashTop + 0.01], [dash, shieldAt(dash) - 0.02]],
        [[1.22, 1.38], [1.78, 1.34], [1.78, 1.9], [1.24, 1.9]],
      ],
      doorLines: p.door_lines ?? [1.19, 1.8],
      bumper: p.bumper ?? { bottom: 0.22, top: 0.72 },
      lights: p.lights ?? 0.79,
      handleHeight: p.handle_height ?? 1.12,
      stepHeight: p.step_height ?? bodyBottom,
    };
  }

  /** Arco de roda cortando uma linha horizontal na altura `bottom` (centro na altura do eixo). */
  private wheelArch(shape: Shape | Path, axle: number, bottom: number, radius: number, towardRear: boolean) {
    const centerY = this.data.exterior.wheel_radius;
    const offset = Math.min(Math.max((bottom - centerY) / radius, -1), 1);
    if (offset >= 1) return;
    const start = Math.asin(offset);
    // Da frente para trás, percorre o arco por cima no sentido horário; de trás para a frente, anti-horário.
    if (towardRear) shape.absarc(axle, centerY, radius, Math.PI - start, start, true);
    else shape.absarc(axle, centerY, radius, start, Math.PI - start, false);
  }

  private buildCab() {
    const e = this.data.exterior;
    const p = this.cabProfile();
    const archRadius = e.wheel_radius + 0.09;
    const cabRear = e.cab_length - 0.01;
    const left = (e.width - e.cab_width) / 2;
    const right = left + e.cab_width;
    const dash = e.dashboard;
    const bottom = p.bodyBottom;
    const cabColor = e.colors?.cab ?? COLORS.cab;

    const body = this.material(cabColor, { clip: 'cab', finish: 'paint' });
    const front = new Shape();
    front.moveTo(p.nose[0][0], bottom);
    for (const point of p.nose) front.lineTo(point[0], point[1]);
    front.lineTo(...p.shieldBase);
    front.lineTo(p.shieldBase[0] + 0.16, p.dashTop);
    front.lineTo(dash, p.dashTop);
    front.lineTo(dash, bottom);
    const archOffset = Math.sqrt(Math.max(archRadius ** 2 - (bottom - e.wheel_radius) ** 2, 0));
    front.lineTo(e.front_axle + archOffset, bottom);
    this.wheelArch(front, e.front_axle, bottom, archRadius, false);
    front.lineTo(p.nose[0][0], bottom);
    this.extrude(front, e.cab_width, body, 0.03);

    const roofStart = p.shieldTop[0] + 0.11;
    const sideShape = new Shape();
    sideShape.moveTo(dash, bottom);
    sideShape.lineTo(cabRear, bottom);
    sideShape.lineTo(cabRear, e.cab_height);
    sideShape.lineTo(roofStart, e.cab_height);
    sideShape.quadraticCurveTo(p.shieldTop[0] + 0.03, e.cab_height, p.shieldTop[0], p.shieldTop[1]);
    sideShape.lineTo(dash, p.shieldAt(dash));
    sideShape.lineTo(dash, bottom);
    // Janelas atrás do painel viram furos na lateral; a janela à frente dele fica sobre o bloco frontal.
    const panes = p.windows.map((points) => points.map(([x, h]) => new Vector2(x, h)));
    for (const pane of panes) if (pane.every((point) => point.x >= dash - 1e-3)) sideShape.holes.push(new Path(pane));
    for (const side of ['left', 'right'] as const) {
      const z = side === 'left' ? e.cab_width / 2 : -e.cab_width / 2;
      const panel = this.addMesh(this.root, new ShapeGeometry(sideShape, 12), this.material(cabColor, { clip: 'cab', side, double: true, finish: 'paint' }));
      panel.position.set(-e.length / 2, 0, z);
      const glass = this.material(COLORS.glass, { clip: 'cab', side, double: true, opacity: 0.35, finish: 'glass' });
      for (const pane of panes) {
        const mesh = this.addMesh(this.root, new ShapeGeometry(new Shape(pane)), glass);
        mesh.position.set(-e.length / 2, 0, z + Math.sign(z) * 0.004);
      }
    }

    const shield = this.material(COLORS.glass, { clip: 'cab', opacity: 0.35, finish: 'glass' });
    this.slab(shield, p.shieldBase, p.shieldTop, e.width / 2, e.cab_width - 0.12, 0.012);
    for (const y of [left + 0.03, right - 0.03]) this.slab(body, p.shieldBase, p.shieldTop, y, 0.06, 0.03);
    // Teto da cabine preenchido até a base da alcova, sem vão entre as duas.
    this.box(this.root, body, p.shieldTop[0], left, e.cab_height - 0.04, cabRear - p.shieldTop[0], e.cab_width, e.alcove_bottom - e.cab_height + 0.04);
    this.box(this.root, this.material(COLORS.cabFloor, { clip: 'cab', finish: 'rubber' }), dash, left + 0.02, e.cab_floor - 0.04, cabRear - dash, e.cab_width - 0.04, 0.04);

    const dark = this.material(COLORS.dashboard, { clip: 'cab', finish: 'plastic' });
    const dashBottom = p.dashTop - 0.53;
    this.box(this.root, dark, p.shieldBase[0] + 0.18, left + 0.03, dashBottom, dash + 0.06 - p.shieldBase[0] - 0.18, e.cab_width - 0.06, p.dashTop + 0.012 - dashBottom);
    const driverY = left + 0.42;
    const wheel = new Group();
    const ring = this.addMesh(wheel, new TorusGeometry(0.19, 0.018, 8, 32), dark);
    ring.rotation.y = Math.PI / 2;
    this.addMesh(wheel, new CylinderGeometry(0.04, 0.04, 0.05, 12), dark).rotation.z = Math.PI / 2;
    wheel.position.copy(this.point(dash + 0.14, p.dashTop - 0.17, driverY));
    wheel.rotation.z = 0.55;
    this.root.add(wheel);
    this.box(this.root, dark, dash + 0.02, e.width / 2 - 0.08, dashBottom, 0.03, 0.03, 0.22);

    const trim = this.material(COLORS.bumper, { clip: false, finish: 'plastic' });
    const { bumper } = p;
    const split = bumper.bottom + (bumper.top - bumper.bottom) * 0.4;
    this.box(this.root, trim, -0.02, left - 0.02, split, 0.26, e.cab_width + 0.04, bumper.top - split);
    this.box(this.root, this.material(COLORS.bumperLow, { clip: false, finish: 'plastic' }), 0, left + 0.05, bumper.bottom, 0.22, e.cab_width - 0.1, split - bumper.bottom);
    const slots = this.material(COLORS.trim, { clip: false, finish: 'plastic' });
    for (const h of [split + 0.08, split + 0.18]) this.box(this.root, slots, -0.03, e.width / 2 - 0.5, h, 0.02, 1.0, 0.04);
    this.box(this.root, slots, -0.012, left + 0.5, p.lights - 0.06, 0.03, e.cab_width - 1.0, 0.04);
    const lamp = this.material(COLORS.light, { clip: false, finish: 'glass' });
    const indicator = this.material(COLORS.indicator, { clip: false, finish: 'glass' });
    for (const [y, outer] of [[left + 0.04, left - 0.004], [right - 0.48, right - 0.006]] as const) {
      this.box(this.root, lamp, -0.004, y, p.lights, 0.05, 0.44, 0.15);
      this.box(this.root, indicator, 0.05, outer, p.lights + 0.01, 0.1, 0.01, 0.1);
    }
    for (const y of [left + 0.35, left + 0.95]) this.box(this.root, dark, p.shieldBase[0] + 0.02, y, p.shieldBase[1] + 0.01, 0.03, 0.48, 0.015);
    // Placa dianteira (sem número) e emblema no centro da grade.
    const plate = this.material('#f4f4f0', { clip: false, finish: 'plastic' });
    this.box(this.root, plate, -0.04, e.width / 2 - 0.26, bumper.bottom + 0.04, 0.012, 0.52, 0.11, { pick: false, round: 0.006 });
    this.box(this.root, this.material('#c9ccce', { clip: false, finish: 'chrome' }), -0.02, e.width / 2 - 0.05, p.lights + 0.02, 0.02, 0.1, 0.07, { pick: false, round: 0.01 });
    const mirrorX = p.shieldBase[0] + 0.31;
    const mirrorH = p.shieldBase[1] - 0.04;
    const doors = p.doorLines.slice(1).map((end, index) => [p.doorLines[index], end] as const);
    for (const [mirror, arm, handle, step] of [
      [left - 0.22, left - 0.14, left - 0.01, left - 0.05],
      [right + 0.06, right, right, right - 0.01],
    ] as const) {
      this.box(this.root, trim, mirrorX, mirror, mirrorH, 0.08, 0.16, 0.31);
      this.box(this.root, trim, mirrorX + 0.05, arm, mirrorH + 0.12, 0.03, 0.14, 0.03);
      for (const [start, end] of doors) {
        this.box(this.root, dark, end - 0.18, handle, p.handleHeight, 0.12, 0.01, 0.03);
        this.box(this.root, trim, start + 0.03, step, p.stepHeight, end - start - 0.06, 0.06, 0.06);
      }
    }
    const seam = this.material('#2a2c2e', { clip: 'cab', finish: 'rubber' });
    for (const [index, x] of p.doorLines.entries()) {
      const top = index === 0 ? p.shieldBase[1] : e.cab_height - 0.06;
      for (const y of [left - 0.003, right - 0.003]) this.box(this.root, seam, x, y, bottom + 0.12, 0.01, 0.006, top - bottom - 0.12);
    }
    this.buildWheels();
  }

  private buildWheels() {
    const e = this.data.exterior;
    const tire = this.material(COLORS.tire, { clip: false, finish: 'rubber' });
    const rim = this.material(COLORS.rim, { clip: false, finish: 'metal' });
    const hub = this.material(COLORS.hub, { clip: false, finish: 'metal' });
    const track = e.cab_width / 2 - 0.14;
    for (const x of [e.front_axle, e.front_axle + e.wheelbase]) {
      for (const sign of [1, -1]) {
        const wheel = this.addMesh(this.root, new CylinderGeometry(e.wheel_radius, e.wheel_radius, 0.2, 32), tire, { pick: false });
        wheel.rotation.x = Math.PI / 2;
        wheel.position.set(x - e.length / 2, e.wheel_radius, sign * track);
        for (const [radius, offset, material] of [[e.wheel_radius * 0.58, 0.105, rim], [e.wheel_radius * 0.21, 0.115, hub]] as const) {
          const disc = this.addMesh(this.root, new CylinderGeometry(radius, radius, 0.012, 24), material, { pick: false });
          disc.rotation.x = Math.PI / 2;
          disc.position.set(x - e.length / 2, e.wheel_radius, sign * (track + offset));
        }
      }
    }
  }

  /** Paredes laterais da extrusão da célula, sem a face frontal abaixo da alcova (passagem para a cabine). */
  private cellPerimeter(shape: Shape) {
    const e = this.data.exterior;
    const source = new ExtrudeGeometry(shape, { depth: e.width, bevelEnabled: false, curveSegments: 16 });
    const sides = source.groups[1];
    const position = source.getAttribute('position');
    const normal = source.getAttribute('normal');
    const positions: number[] = [];
    const normals: number[] = [];
    for (let i = sides.start; i < sides.start + sides.count; i += 3) {
      let passage = true;
      for (let k = 0; k < 3; k += 1) {
        if (Math.abs(position.getX(i + k) - e.cab_length) > 1e-4 || position.getY(i + k) > e.alcove_bottom + 1e-3) passage = false;
      }
      if (passage) continue;
      for (let k = 0; k < 3; k += 1) {
        positions.push(position.getX(i + k), position.getY(i + k), position.getZ(i + k));
        normals.push(normal.getX(i + k), normal.getY(i + k), normal.getZ(i + k));
      }
    }
    source.dispose();
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
    geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3));
    geometry.translate(-e.length / 2, 0, -e.width / 2);
    return geometry;
  }

  private buildCell() {
    const e = this.data.exterior;
    const cellColor = e.colors?.cell ?? COLORS.cell;
    const trimColor = e.colors?.trim ?? COLORS.trim;
    const shape = new Shape();
    shape.moveTo(e.cab_length, e.cell_bottom);
    shape.lineTo(e.length, e.cell_bottom);
    shape.lineTo(e.length, e.height - 0.06);
    shape.quadraticCurveTo(e.length, e.height, e.length - 0.06, e.height);
    if (e.alcove_style === 'raked') {
      // Frente reta no alto e inclinada para trás até a base da alcova.
      shape.lineTo(e.alcove_front + 0.04, e.height);
      shape.quadraticCurveTo(e.alcove_front, e.height, e.alcove_front, e.height - 0.04);
      shape.lineTo(e.alcove_front, e.alcove_bottom + (e.height - e.alcove_bottom) * 0.55);
      shape.lineTo(e.alcove_bottom_front, e.alcove_bottom);
    } else {
      shape.lineTo(e.alcove_front + 0.6, e.height);
      shape.lineTo(e.alcove_front + 0.02, e.alcove_bottom + 0.17);
      shape.quadraticCurveTo(e.alcove_front - 0.01, e.alcove_bottom + 0.07, e.alcove_front + 0.08, e.alcove_bottom + 0.03);
      shape.quadraticCurveTo(e.alcove_front + 0.14, e.alcove_bottom, e.alcove_bottom_front, e.alcove_bottom);
    }
    shape.lineTo(e.cab_length, e.alcove_bottom);
    shape.lineTo(e.cab_length, e.cell_bottom);

    this.addMesh(this.root, this.cellPerimeter(shape), this.material(cellColor, { double: true, finish: 'body' }));
    for (const side of ['left', 'right'] as const) {
      const wall = this.addMesh(this.root, new ShapeGeometry(shape, 16), this.material(cellColor, { side, double: true, finish: 'body' }));
      wall.position.set(-e.length / 2, 0, side === 'left' ? e.width / 2 : -e.width / 2);
    }
    // Faixas da parede frontal da célula fora da largura da cabine e acima do teto dela.
    const front = this.material(cellColor, { double: true, finish: 'body' });
    const margin = (e.width - e.cab_width) / 2;
    for (const y of [0, e.width - margin]) this.box(this.root, front, e.cab_length - 0.01, y, e.cell_bottom, 0.02, margin, e.alcove_bottom - e.cell_bottom);
    this.box(this.root, front, e.cab_length - 0.12, margin, e.cab_height, 0.13, e.cab_width, e.alcove_bottom - e.cab_height);

    const skirt = new Shape();
    const rearAxle = e.front_axle + e.wheelbase;
    const archRadius = e.wheel_radius + 0.06;
    const archOffset = Math.sqrt(Math.max(archRadius ** 2 - (e.skirt_bottom - e.wheel_radius) ** 2, 0));
    skirt.moveTo(e.cab_length, e.cell_bottom);
    skirt.lineTo(e.cab_length, e.skirt_bottom);
    skirt.lineTo(rearAxle - archOffset, e.skirt_bottom);
    this.wheelArch(skirt, rearAxle, e.skirt_bottom, archRadius, true);
    skirt.lineTo(e.length, e.skirt_bottom);
    skirt.lineTo(e.length, e.cell_bottom);
    skirt.lineTo(e.cab_length, e.cell_bottom);
    this.extrude(skirt, e.width - 0.02, this.material(trimColor, { clip: false, finish: 'plastic' }));

    if (e.stripe) {
      const { bottom, top, color = trimColor, pinstripe } = e.stripe;
      // Filetes finos nas bordas da faixa, levemente salientes para não disputar profundidade com ela.
      const rows = pinstripe ? [bottom, top - pinstripe.height] : [];
      for (const side of ['left', 'right'] as const) {
        const y = side === 'left' ? -0.006 : e.width - 0.006;
        this.box(this.root, this.material(color, { side }), e.cab_length, y, bottom, e.cell_length, 0.012, top - bottom);
        for (const h of rows) this.box(this.root, this.material(pinstripe!.color, { side }), e.cab_length, y - 0.001, h, e.cell_length, 0.014, pinstripe!.height);
      }
      this.box(this.root, this.material(color), e.length - 0.006, 0, bottom, 0.012, e.width, top - bottom);
      for (const h of rows) this.box(this.root, this.material(pinstripe!.color), e.length - 0.007, 0, h, 0.014, e.width, pinstripe!.height);
    }
    this.buildInteriorLining();

    const tail = this.material(COLORS.tail, { clip: false, finish: 'glass' });
    const bumperTop = e.skirt_bottom + 0.29;
    this.box(this.root, this.material(COLORS.bumper, { clip: false, finish: 'plastic' }), e.length - 0.1, 0.02, bumperTop - 0.32, 0.16, e.width - 0.04, 0.32);
    this.box(this.root, tail, e.length + 0.055, 0.12, bumperTop - 0.24, 0.01, 0.3, 0.14);
    this.box(this.root, tail, e.length + 0.055, e.width - 0.42, bumperTop - 0.24, 0.01, 0.3, 0.14);
    this.box(this.root, this.material('#f4f4f0', { clip: false, finish: 'plastic' }), e.length + 0.06, e.width / 2 - 0.26, bumperTop - 0.2, 0.012, 0.52, 0.11, { pick: false, round: 0.006 });

    const interior = this.data.interior;
    this.box(this.root, this.material(COLORS.floor, { finish: 'floor' }), interior.originX, e.wall_thickness, e.cell_bottom, interior.length, interior.width, e.floor_height - e.cell_bottom - 0.001);
    // Sombras suaves nos encontros entre piso e paredes (simulam oclusão ambiente).
    const floorY = e.floor_height + 0.003;
    const centerX = interior.originX + interior.length / 2 - e.length / 2;
    const strips: [number, number, number, number][] = [
      [centerX, -e.width / 2 + e.wall_thickness + 0.09, interior.length, 0],
      [centerX, e.width / 2 - e.wall_thickness - 0.09, interior.length, Math.PI],
      [interior.originX - e.length / 2 + 0.09, 0, interior.width, Math.PI / 2],
      [interior.originX + interior.length - e.length / 2 - 0.09, 0, interior.width, -Math.PI / 2],
    ];
    for (const [x, z, span, angle] of strips) {
      const holder = new Group();
      holder.position.set(x, 0, z);
      holder.rotation.y = angle;
      holder.add(this.shadowPlane(span, 0.18, 0.32, new Vector3(0, floorY, 0), edgeShadowTexture()));
      this.root.add(holder);
    }
  }

  /**
   * Revestimento interno bege das paredes laterais e traseira, do piso ao teto, com recortes
   * nas janelas e portas. Esconde a faixa e os acessórios externos vistos por dentro.
   */
  private buildInteriorLining() {
    const e = this.data.exterior;
    const inset = 0.004;
    // Só janelas atravessam o revestimento: a porta fechada mostra por dentro o próprio revestimento,
    // em vez do verso da faixa pintada sobre ela.
    const through = this.data.openings.filter((o) => o.kind === 'window');
    // O painel começa abaixo da abertura mais baixa (a parte abaixo do piso fica escondida por ele),
    // e só recebe recortes que caibam inteiros no contorno, para a triangulação não se desfazer.
    const bottom = Math.min(e.floor_height, ...through.map((o) => o.bottom)) - 0.01;
    const top = e.height - e.roof_thickness;
    const panel = (side: Side | 'rear', start: number, end: number) => {
      const shape = roundedRect(end - start, top - bottom, 0, start, bottom);
      const fits = (o: Opening) => o.side === side && o.along > start && o.along + o.width < end && o.bottom > bottom && o.bottom + o.height < top;
      for (const o of through.filter(fits)) {
        const radius = o.corner_radius ?? (o.kind === 'window' ? 0.06 : 0);
        const hole = roundedRect(o.width, o.height, radius, o.along, o.bottom);
        shape.holes.push(new Path(hole.getPoints(10)));
      }
      const material = this.material(COLORS.wallLining, { side: side === 'rear' ? undefined : side, double: true, finish: 'wall' });
      const mesh = this.addMesh(this.root, new ShapeGeometry(shape, 10), material, { pick: false });
      mesh.castShadow = false;
      if (side === 'rear') {
        mesh.rotation.y = Math.PI / 2;
        mesh.position.set(e.length / 2 - e.wall_thickness - inset, 0, e.width / 2);
      } else {
        const z = e.width / 2 - e.wall_thickness - inset;
        mesh.position.set(-e.length / 2, 0, side === 'left' ? z : -z);
      }
    };
    panel('left', e.cab_length, e.length - e.wall_thickness);
    panel('right', e.cab_length, e.length - e.wall_thickness);
    panel('rear', e.wall_thickness, e.width - e.wall_thickness);
  }

  private buildOpenings() {
    const e = this.data.exterior;
    const panel = e.colors?.cell ?? COLORS.panel;
    for (const opening of this.data.openings) {
      if (WALL_DETAILS.has(opening.kind)) {
        this.wallDetail(opening);
        continue;
      }
      const side = opening.side === 'rear' ? undefined : opening.side;
      const isWindow = opening.kind === 'window';
      // Janelas: moldura de borracha preta com cantos arredondados e vidro escuro com reflexo.
      const frame = isWindow
        ? this.material('#1e2022', { side, finish: 'rubber' })
        : this.material(COLORS.frame, { side, finish: 'plastic' });
      const fill = isWindow
        ? this.material(COLORS.window, { side, finish: 'glass' })
        : this.material(panel, { side, finish: 'body' });
      const inset = Math.min(0.035, opening.width / 6, opening.height / 6);
      // Cantos arredondados no plano da parede: janelas por padrão; portas e portinholas pelo YAML.
      const radius = opening.corner_radius ?? (isWindow ? 0.06 : 0);
      const innerRadius = Math.max(radius - inset, 0.012);
      const rear = opening.side === 'rear';
      const part = (material: Material, x: number, y: number, h: number, length: number, width: number, height: number, r: number) => {
        if (radius > 0) this.roundedPanel(material, x, y, h, length, width, height, r, rear);
        else this.box(this.root, material, x, y, h, length, width, height);
      };
      if (rear) {
        const y = opening.along;
        part(frame, e.length - 0.01, y, opening.bottom, 0.02, opening.width, opening.height, radius);
        part(fill, e.length - 0.008, y + inset, opening.bottom + inset, 0.028, opening.width - 2 * inset, opening.height - 2 * inset, innerRadius);
      } else {
        const outer = opening.side === 'left' ? -0.01 : e.width - 0.01;
        const inner = opening.side === 'left' ? -0.014 : e.width - 0.014;
        part(frame, opening.along, outer, opening.bottom, opening.width, 0.02, opening.height, radius);
        part(fill, opening.along + inset, inner, opening.bottom + inset, opening.width - 2 * inset, 0.028, opening.height - 2 * inset, innerRadius);
      }
      if (isWindow && opening.curtains) this.windowCurtains(opening);
    }
  }

  /**
   * Painel com cantos arredondados no plano da parede, nas mesmas coordenadas de `box`.
   * Nas laterais, a espessura está em `width`; na traseira (`rear`), em `length`.
   */
  private roundedPanel(material: Material, x: number, y: number, h: number, length: number, width: number, height: number, radius: number, rear: boolean) {
    const e = this.data.exterior;
    const span = rear ? width : length;
    const depth = rear ? length : width;
    const shape = roundedRect(span, height, radius);
    const mesh = this.addMesh(this.root, new ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 8 }), material);
    if (rear) {
      mesh.rotation.y = Math.PI / 2;
      mesh.position.set(x - e.length / 2, h, e.width / 2 - y);
    } else {
      mesh.position.set(x - e.length / 2, h, e.width / 2 - y - depth);
    }
    return mesh;
  }

  /** Pequenos acessórios presos à parede: fechadura, tampa redonda, tomada externa e luz de posição. */
  private wallDetail(opening: Opening) {
    const e = this.data.exterior;
    const side = opening.side === 'rear' ? undefined : opening.side;
    const h = opening.bottom + opening.height / 2;
    const center = opening.side === 'rear'
      ? this.point(e.length, h, opening.along + opening.width / 2)
      : this.point(opening.along + opening.width / 2, h, opening.side === 'left' ? 0 : e.width);
    const normal = opening.side === 'rear' ? new Vector3(1, 0, 0) : new Vector3(0, 0, opening.side === 'left' ? 1 : -1);
    // Sobre uma porta ou portinhola, o acessório se apoia no painel, que sobressai da parede.
    const onPanel = this.data.openings.some((other) => !WALL_DETAILS.has(other.kind) && other.side === opening.side
      && opening.along >= other.along && opening.along + opening.width <= other.along + other.width
      && opening.bottom >= other.bottom && opening.bottom + opening.height <= other.bottom + other.height);
    center.addScaledVector(normal, onPanel ? 0.015 : 0);
    // Grupo com +Z apontando para fora da parede.
    const group = new Group();
    group.position.copy(center);
    group.lookAt(center.clone().add(normal));
    this.root.add(group);
    const { width, height } = opening;
    const disc = (radius: number, depth: number, material: Material) => {
      const mesh = this.addMesh(group, new CylinderGeometry(radius, radius, depth, 32), material, { pick: false });
      mesh.rotation.x = Math.PI / 2;
      mesh.position.z = depth / 2;
    };
    const plate = (w: number, ph: number, depth: number, y: number, material: Material, round = 0) => {
      const geometry = round > 0 ? new RoundedBoxGeometry(w, ph, depth, 3, round) : new BoxGeometry(w, ph, depth);
      const mesh = this.addMesh(group, geometry, material, { pick: false });
      mesh.position.set(0, y, depth / 2);
    };
    const radius = Math.min(width, height) / 2;
    if (opening.kind === 'lock') {
      disc(radius, 0.014, this.material('#151617', { side, finish: 'rubber' }));
      disc(radius * 0.35, 0.02, this.material('#c9ccce', { side, finish: 'chrome' }));
    } else if (opening.kind === 'cap') {
      disc(radius, 0.016, this.material('#151617', { side, finish: 'plastic' }));
      disc(radius * 0.68, 0.022, this.material('#2a2c2e', { side, finish: 'plastic' }));
    } else if (opening.kind === 'socket') {
      plate(width, height, 0.03, 0, this.material('#f1efe8', { side, finish: 'plastic' }), 0.012);
      plate(width * 0.8, 0.004, 0.032, height * 0.3, this.material('#b9b6ad', { side, finish: 'plastic' }));
    } else {
      plate(width, height / 2, 0.025, height / 4, this.material('#f4f2ea', { side, finish: 'glass' }));
      plate(width, height / 2, 0.025, -height / 4, this.material('#c4262e', { side, finish: 'glass' }));
    }
  }

  /** Cortinas franzidas nas duas laterais da janela, do lado de dentro. */
  private windowCurtains(opening: Opening) {
    const e = this.data.exterior;
    const panelWidth = Math.min(0.22, opening.width * 0.28);
    const top = opening.bottom + opening.height + 0.04;
    const height = opening.height + 0.1;
    const fabric = this.material('#ffffff', { side: undefined, double: true, finish: 'curtain' });
    for (const start of [opening.along - 0.03, opening.along + opening.width + 0.03 - panelWidth]) {
      if (opening.side === 'rear') {
        this.curtainPanel(fabric, e.length - e.wall_thickness - 0.03, start, top - height, height, panelWidth, 'x');
      } else {
        const y = opening.side === 'left' ? e.wall_thickness + 0.03 : e.width - e.wall_thickness - 0.03;
        this.curtainPanel(fabric, start, y, top - height, height, panelWidth, 'y');
      }
    }
  }

  /**
   * Painel de tecido franzido (ondulado). Com `across` = 'y', o painel corre ao longo do veículo
   * (janelas laterais) a partir de x; com 'x', corre na largura (janela traseira) a partir de y.
   */
  private curtainPanel(material: Material, x: number, y: number, bottom: number, height: number, span: number, across: 'x' | 'y') {
    const geometry = new PlaneGeometry(span, height, 24, 1);
    const position = geometry.getAttribute('position');
    for (let i = 0; i < position.count; i += 1) position.setZ(i, Math.sin((position.getX(i) / span) * Math.PI * 8) * 0.018);
    geometry.computeVertexNormals();
    const mesh = this.addMesh(this.root, geometry, material, { pick: false });
    mesh.castShadow = false;
    if (across === 'y') mesh.position.copy(this.point(x + span / 2, bottom + height / 2, y));
    else {
      mesh.position.copy(this.point(x, bottom + height / 2, y + span / 2));
      mesh.rotation.y = Math.PI / 2;
    }
    return mesh;
  }

  private buildFixtures() {
    const e = this.data.exterior;
    for (const fixture of this.data.fixtures) {
      if (fixture.kind === 'ladder') {
        const rail = this.material(COLORS.frame, { clip: false, finish: 'metal' });
        for (const y of [fixture.y, fixture.y + fixture.width - 0.03]) {
          this.box(this.root, rail, fixture.x, y, fixture.z, fixture.length, 0.03, fixture.height, { round: 0.012 });
        }
        for (let h = fixture.z + 0.2; h < fixture.z + fixture.height; h += 0.3) {
          this.box(this.root, rail, fixture.x + fixture.length - 0.03, fixture.y, h, 0.03, fixture.width, 0.025, { round: 0.01 });
        }
        continue;
      }
      if (fixture.kind === 'curtain') {
        // Cortina franzida pendurada: largura em y, altura em z, a partir da posição x.
        this.curtainPanel(this.material('#ffffff', { double: true, finish: 'curtain' }), fixture.x, fixture.y, fixture.z, fixture.height, fixture.width, 'x');
        continue;
      }
      if (fixture.kind === 'ceiling_light') {
        this.box(this.root, this.material('#fbf8f0', { finish: 'light' }), fixture.x, fixture.y, fixture.z, fixture.length, fixture.width, fixture.height, { pick: false, round: 0.01 });
        continue;
      }
      if (fixture.kind === 'roof_vent') {
        this.box(this.root, this.material('#eef0f0', { finish: 'plastic' }), fixture.x, fixture.y, fixture.z, fixture.length, fixture.width, fixture.height, { round: 0.02 });
        this.box(this.root, this.material('#9fb0bb', { finish: 'glass', opacity: 0.85 }), fixture.x + 0.05, fixture.y + 0.05, fixture.z + fixture.height, fixture.length - 0.1, fixture.width - 0.1, 0.012, { pick: false });
        // Moldura branca da claraboia vista por dentro, logo abaixo do teto.
        this.box(this.root, this.material('#f6f6f2', { finish: 'plastic' }), fixture.x - 0.05, fixture.y - 0.05, e.height - e.roof_thickness - 0.02, fixture.length + 0.1, fixture.width + 0.1, 0.02, { pick: false, round: 0.008 });
        continue;
      }
      if (fixture.kind === 'roof_bar') {
        // Barra transversal de suporte do painel solar, com pés nas extremidades.
        const metal = this.material('#b8bcbf', { finish: 'metal' });
        const foot = Math.min(0.03, fixture.height / 2);
        this.box(this.root, metal, fixture.x, fixture.y, fixture.z + foot, fixture.length, fixture.width, fixture.height - foot, { round: 0.008 });
        for (const y of [fixture.y, fixture.y + fixture.width - 0.08]) {
          this.box(this.root, metal, fixture.x - 0.01, y, fixture.z, fixture.length + 0.02, 0.08, foot + 0.01, { pick: false });
        }
        continue;
      }
      if (fixture.kind === 'chimney') {
        // Chaminé redonda do aquecedor, com chapéu.
        const radius = Math.min(fixture.length, fixture.width) / 2;
        const shell = this.material('#e9e8e3', { finish: 'plastic' });
        const stem = this.addMesh(this.root, new CylinderGeometry(radius * 0.7, radius * 0.8, fixture.height - 0.025, 24), shell);
        stem.position.copy(this.point(fixture.x + fixture.length / 2, fixture.z + (fixture.height - 0.025) / 2, fixture.y + fixture.width / 2));
        const cap = this.addMesh(this.root, new CylinderGeometry(radius * 0.6, radius, 0.025, 24), shell);
        cap.position.copy(this.point(fixture.x + fixture.length / 2, fixture.z + fixture.height - 0.0125, fixture.y + fixture.width / 2));
        continue;
      }
      if (fixture.kind === 'antenna_base') {
        this.box(this.root, this.material('#dcdcd6', { finish: 'plastic' }), fixture.x, fixture.y, fixture.z, fixture.length, fixture.width, fixture.height, { round: Math.min(0.02, fixture.height / 2) });
        continue;
      }
      if (fixture.kind === 'deflector') {
        // Defletor de ar: rampa baixa na frente, subindo até a claraboia.
        const shape = new Shape();
        shape.moveTo(fixture.x, fixture.z);
        shape.lineTo(fixture.x + fixture.length, fixture.z);
        shape.lineTo(fixture.x + fixture.length, fixture.z + fixture.height);
        shape.lineTo(fixture.x + fixture.length - 0.02, fixture.z + fixture.height);
        shape.lineTo(fixture.x, fixture.z);
        const geometry = new ExtrudeGeometry(shape, { depth: fixture.width, bevelEnabled: false });
        geometry.translate(-e.length / 2, 0, e.width / 2 - fixture.y - fixture.width);
        this.addMesh(this.root, geometry, this.material('#ecebe6', { finish: 'plastic' }));
        continue;
      }
      const color = fixture.kind === 'solar_panel' ? COLORS.solar : fixture.kind === 'awning' ? COLORS.awning : COLORS.light;
      const finish: Finish = fixture.kind === 'solar_panel' ? 'glass' : 'plastic';
      const side = fixture.kind === 'awning' && fixture.y >= e.width / 2 ? 'right' : undefined;
      this.box(this.root, this.material(color, { side, finish }), fixture.x, fixture.y, fixture.z, fixture.length, fixture.width, fixture.height, { round: fixture.kind === 'awning' ? 0.05 : 0.01 });
    }
  }

  /** Decalques na carroceria: logotipos e nomes nas laterais, na frente da alcova e na traseira. */
  private buildDecals() {
    const e = this.data.exterior;
    for (const decal of this.data.decals) {
      const texture = decal.text ? textDecalTexture(decal.text, decal.color) : stripesDecalTexture(decal.color);
      for (const face of decal.sides) {
        const material = new MeshStandardMaterial({ map: texture, transparent: true, depthWrite: false, roughness: 0.5, side: DoubleSide });
        material.userData.baseOpacity = 1;
        material.clipShadows = true;
        this.clipped.cell.push(material);
        if (face === 'left' || face === 'right') this.sides[face].push(material);
        const size = Math.max(decal.width, decal.height);
        const mesh = new Mesh(new PlaneGeometry(size, size), material);
        const center = decal.along + decal.width / 2;
        let position: Vector3;
        let normal: Vector3;
        if (face === 'left' || face === 'right') {
          position = this.point(center, decal.bottom + decal.height / 2, face === 'left' ? 0 : e.width);
          normal = new Vector3(0, 0, face === 'left' ? 1 : -1);
        } else if (face === 'rear') {
          position = this.point(e.length, decal.bottom + decal.height / 2, center);
          normal = new Vector3(1, 0, 0);
        } else if (e.alcove_style === 'raked') {
          position = this.point(e.alcove_front, decal.bottom + decal.height / 2, center);
          normal = new Vector3(-1, 0, 0);
        } else {
          // Frente inclinada da alcova: do topo (alcove_front + 0,6) até alcove_bottom + 0,17.
          const low = { x: e.alcove_front + 0.02, h: e.alcove_bottom + 0.17 };
          const run = e.alcove_front + 0.6 - low.x;
          const rise = e.height - low.h;
          const slope = Math.hypot(run, rise);
          const h = decal.bottom + (decal.height / 2) * (rise / slope);
          position = this.point(low.x + ((h - low.h) * run) / rise, h, center);
          normal = new Vector3(-rise / slope, run / slope, 0);
        }
        mesh.position.copy(position.addScaledVector(normal, 0.012));
        mesh.lookAt(position.clone().add(normal));
        mesh.renderOrder = 2;
        this.root.add(mesh);
      }
    }
  }

  private buildModule(group: Group, layoutId: string, module: LayoutModule) {
    const materials: MeshStandardMaterial[] = [];
    this.collecting = materials;
    this.collectingId = module.module_id;
    // Alcova: sem corte; cabine: corte próprio, acima dos bancos.
    const clip: ClipGroup = module.x >= 0 ? 'cell' : module.z >= this.data.interior.alcoveFloor ? false : 'cab';
    const color = (value: string, finish: Finish = 'plain') => this.material(value, { clip, double: true, finish });
    const main = color(MODULE_COLORS[module.kind], KIND_FINISH[module.kind]);
    const { x, y, z, length, width, height } = module;
    // Cantos arredondados conforme o acabamento: almofadas abauladas, móveis com bordas suaves.
    const box = (material: Material, bx: number, by: number, bz: number, bl: number, bw: number, bh: number, options: BoxOptions = {}) =>
      this.interiorBox(group, material, bx, by, bz, bl, bw, bh, { round: ROUNDING[material.userData.finish as Finish] ?? 0, ...options });

    switch (module.kind) {
      case 'seat': {
        // Base de madeira, painel de madeira atrás do encosto e almofada do encosto apoiada sobre a do assento.
        const seatHeight = Math.min(0.45, height);
        const panel = module.backrest ? 0.02 : 0;
        const back = 0.11;
        const strip = (offset: number, thickness: number) => {
          if (module.backrest === 'left') return { x, y: y + offset, length, width: thickness };
          if (module.backrest === 'right') return { x, y: y + width - offset - thickness, length, width: thickness };
          if (module.backrest === 'front') return { x: x + offset, y, length: thickness, width };
          return { x: x + length - offset - thickness, y, length: thickness, width };
        };
        let seat = { x, y, length, width };
        if (module.backrest === 'left') seat = { ...seat, y: y + panel, width: width - panel };
        if (module.backrest === 'right') seat = { ...seat, width: width - panel };
        if (module.backrest === 'front') seat = { ...seat, x: x + panel, length: length - panel };
        if (module.backrest === 'rear') seat = { ...seat, length: length - panel };
        const wood = color(COLORS.wood, 'wood');
        box(wood, seat.x, seat.y, z, seat.length, seat.width, seatHeight - 0.12);
        box(main, seat.x, seat.y, z + seatHeight - 0.12, seat.length, seat.width, 0.12);
        if (module.backrest) {
          const p = strip(0, panel);
          box(wood, p.x, p.y, z, p.length, p.width, height);
          const r = strip(panel, back);
          box(color(COLORS.backrest, 'fabric'), r.x, r.y, z + seatHeight, r.length, r.width, height - seatHeight - 0.02);
        }
        break;
      }
      case 'cab_seat': {
        const fabric = color(COLORS.seatFabric, 'fabric');
        const towardRear = module.facing === 'rear';
        const backX = towardRear ? x : x + length - 0.12;
        const cushionX = towardRear ? x + 0.12 : x;
        box(color(COLORS.dashboard, 'plastic'), x + 0.08, y + 0.08, z, length - 0.16, width - 0.16, 0.3);
        box(fabric, cushionX, y, z + 0.3, length - 0.12, width, 0.14);
        box(main, backX, y, z + 0.3, 0.12, width, height - 0.48);
        box(fabric, backX, y + width / 2 - 0.13, z + height - 0.18, 0.1, 0.26, 0.18);
        break;
      }
      case 'table': {
        box(main, x, y, z + height - 0.03, length, width, Math.min(0.03, height));
        const leg = this.addMesh(group, new CylinderGeometry(0.025, 0.025, z, 12), color('#8c8c88', 'metal'));
        leg.position.copy(this.point(this.data.interior.originX + x + length / 2, this.data.exterior.floor_height + z / 2, this.data.exterior.wall_thickness + y + width / 2));
        break;
      }
      case 'partition': {
        // Divisória fina: espessura em x, largura em y; canto superior voltado para o corredor arredondado.
        const shape = new Shape();
        const r = Math.min(0.1, width / 2, height / 2);
        shape.moveTo(0, 0);
        shape.lineTo(width, 0);
        shape.lineTo(width, height - r);
        shape.quadraticCurveTo(width, height, width - r, height);
        shape.lineTo(0, height);
        shape.lineTo(0, 0);
        const geometry = new ExtrudeGeometry(shape, { depth: length, bevelEnabled: false, curveSegments: 10 });
        geometry.rotateY(Math.PI / 2);
        const panel = this.addMesh(group, geometry, main);
        panel.position.copy(this.point(this.data.interior.originX + x, this.data.exterior.floor_height + z, this.data.exterior.wall_thickness + y));
        break;
      }
      case 'kitchen': {
        const top = 0.03;
        box(main, x, y, z, length, width, height - top);
        box(color('#ddd6c8', 'laminate'), x, y, z + height - top, length, width, top);
        // Peça única de inox: cuba quadrada à direita de quem está de frente para a bancada
        // (lado da frente do veículo) e fogão de duas bocas em diagonal à esquerda.
        const steel = color(COLORS.steel, 'metal');
        const counter = z + height;
        const flat = (material: Material, fx: number, fy: number, fz: number, fl: number, fw: number, radius: number, thickness: number) => {
          const geometry = new ExtrudeGeometry(roundedRect(fl, fw, radius), { depth: thickness, bevelEnabled: false, curveSegments: 10 });
          geometry.rotateX(-Math.PI / 2);
          const mesh = this.addMesh(group, geometry, material);
          mesh.position.copy(this.point(this.data.interior.originX + fx, this.data.exterior.floor_height + fz, this.data.exterior.wall_thickness + fy));
          return mesh;
        };
        const plate = { x: x + 0.03, y: y + 0.03, length: length - 0.06, width: width - 0.07 };
        flat(steel, plate.x, plate.y, counter, plate.length, plate.width, 0.025, 0.012);
        const bowl = Math.min(0.36, plate.width - 0.06);
        const bowlX = plate.x + 0.04;
        const bowlY = plate.y + (plate.width - bowl) / 2;
        flat(color('#8d9396', 'metal'), bowlX, bowlY, counter + 0.012, bowl, bowl, 0.1, 0.002);
        flat(color('#6f7578', 'metal'), bowlX + 0.03, bowlY + 0.03, counter + 0.014, bowl - 0.06, bowl - 0.06, 0.07, 0.001);
        const drain = this.addMesh(group, new CylinderGeometry(0.022, 0.022, 0.003, 20), color('#4a4f52', 'metal'));
        drain.position.copy(this.point(this.data.interior.originX + bowlX + bowl / 2, this.data.exterior.floor_height + counter + 0.016, this.data.exterior.wall_thickness + bowlY + bowl / 2));
        const black = color(COLORS.hob, 'plastic');
        const hobStart = bowlX + bowl + 0.05;
        const hobLength = plate.x + plate.length - 0.03 - hobStart;
        for (const [fx, fy] of [[0.73, 0.3], [0.27, 0.72]]) {
          const cx = hobStart + hobLength * fx;
          const cy = plate.y + plate.width * fy;
          const center = this.point(this.data.interior.originX + cx, this.data.exterior.floor_height + counter + 0.02, this.data.exterior.wall_thickness + cy);
          const ring = this.addMesh(group, new TorusGeometry(0.065, 0.007, 8, 32), black);
          ring.rotation.x = Math.PI / 2;
          ring.position.copy(center);
          const cap = this.addMesh(group, new CylinderGeometry(0.032, 0.036, 0.016, 24), black);
          cap.position.copy(center);
          for (const angle of [0, Math.PI / 2]) {
            const bar = this.addMesh(group, new BoxGeometry(0.17, 0.008, 0.012), black);
            bar.position.copy(center).add(new Vector3(0, 0.012, 0));
            bar.rotation.y = angle + Math.PI / 4;
          }
        }
        // Geladeira na parte traseira; à frente, coluna com gaveta e porta, como nas fotos.
        const face = this.aisleFace(module);
        const fridgeWidth = Math.min(0.55, length * 0.6);
        const split = x + length - fridgeWidth;
        const bottom = z + 0.06;
        const panelTop = z + height - top - 0.03;
        const drawerBottom = panelTop - 0.14;
        const door = color(COLORS.doorPanel, 'laminate');
        const knob = color(COLORS.hob, 'plastic');
        this.frontPanel(group, module, face, x + 0.03, split - 0.02, drawerBottom, panelTop, door);
        this.frontPanel(group, module, face, x + 0.03, split - 0.02, bottom, drawerBottom - 0.025, door);
        const knobX = (x + split) / 2 - 0.015;
        this.frontPanel(group, module, face, knobX, knobX + 0.03, drawerBottom + 0.055, drawerBottom + 0.085, knob, 0.024);
        this.frontPanel(group, module, face, knobX, knobX + 0.03, drawerBottom - 0.12, drawerBottom - 0.09, knob, 0.024);
        this.frontPanel(group, module, face, split + 0.01, x + length - 0.02, bottom, panelTop - 0.07, color(COLORS.fridge, 'wood'));
        this.frontPanel(group, module, face, split + 0.01, x + length - 0.02, panelTop - 0.065, panelTop, knob);
        break;
      }
      case 'cabinet': {
        box(main, x, y, z, length, width, height);
        const face = this.aisleFace(module);
        const count = Math.max(1, Math.round(length / 0.5));
        const step = length / count;
        const door = color(COLORS.doorPanel, 'laminate');
        for (let i = 0; i < count; i += 1) {
          this.frontPanel(group, module, face, x + i * step + 0.025, x + (i + 1) * step - 0.025, z + 0.04, z + height - 0.04, door);
        }
        break;
      }
      case 'bathroom':
        this.buildRoom(group, module, main);
        break;
      case 'toilet': {
        // Assento e tampa na parte da frente; volume do cassete atrás, junto à parede do fundo.
        const seatLength = length * 0.62;
        box(main, x, y, z, length, width, height - 0.06);
        box(color('#e2e2de', 'ceramic'), x + 0.03, y + 0.03, z + height - 0.06, seatLength - 0.03, width - 0.06, 0.04);
        box(main, x + seatLength + 0.02, y, z + height - 0.06, length - seatLength - 0.02, width, 0.06);
        break;
      }
      case 'washbasin':
        if (module.corner) {
          this.cornerPrism(group, module, color(COLORS.bathroomCabinet, 'plastic'), 0, 1, z, height - 0.06);
          this.cornerPrism(group, module, main, 0, 1, z + height - 0.06, 0.06);
          this.cornerPrism(group, module, color(COLORS.steel, 'metal'), 0.1, 0.68, z + height, 0.006);
          break;
        }
        box(color(COLORS.bathroomCabinet, 'plastic'), x, y, z, length, width, height - 0.06);
        box(main, x, y, z + height - 0.06, length, width, 0.06);
        box(color(COLORS.steel, 'metal'), x + 0.08, y + 0.08, z + height, length - 0.16, width - 0.14, 0.006, { round: 0.003 });
        break;
      case 'bed':
        box(main, x, y, z, length, width, height - 0.05);
        box(color('#e6ecef', 'fabric'), x + 0.02, y + 0.02, z + height - 0.05, length - 0.04, width - 0.04, 0.05);
        break;
      default:
        box(main, x, y, z, length, width, height);
    }
    this.collecting = undefined;
    this.collectingId = undefined;
    // Sombra de contato sob móveis apoiados no piso da célula.
    if (module.x >= 0 && module.z <= 0.01 && !['bathroom', 'shower_tray', 'mirror'].includes(module.kind)) {
      const e = this.data.exterior;
      const center = this.point(this.data.interior.originX + x + length / 2, e.floor_height + 0.004, e.wall_thickness + y + width / 2);
      group.add(this.shadowPlane(length + 0.12, width + 0.12, 0.42, center));
    }
    this.moduleMaterials.set(`${layoutId}:${module.module_id}`, materials);
  }

  /**
   * Prisma triangular com o ângulo reto no canto indicado do módulo. from/to definem, como frações
   * dos catetos, um triângulo menor a partir do canto (0 e 1 = triângulo inteiro).
   */
  private cornerPrism(group: Group, module: LayoutModule, material: Material, from: number, to: number, z: number, height: number, options: BoxOptions = {}) {
    const e = this.data.exterior;
    const corner = module.corner ?? 'rear-left';
    const cx = corner.startsWith('rear') ? module.x + module.length : module.x;
    const cy = corner.endsWith('left') ? module.y : module.y + module.width;
    const dx = (corner.startsWith('rear') ? -1 : 1) * module.length;
    const dy = (corner.endsWith('left') ? 1 : -1) * module.width;
    const toScene = (ix: number, iy: number) => new Vector2(
      this.data.interior.originX + ix - e.length / 2,
      e.wall_thickness + iy - e.width / 2,
    );
    const shape = new Shape([
      toScene(cx + dx * from, cy + dy * from),
      toScene(cx + dx * to, cy + dy * from),
      toScene(cx + dx * from, cy + dy * to),
    ]);
    const geometry = new ExtrudeGeometry(shape, { depth: height, bevelEnabled: false });
    // A extrusão segue o eixo Z da forma; girando -90° em X ela passa a subir no eixo vertical da cena.
    geometry.rotateX(-Math.PI / 2);
    geometry.translate(0, e.floor_height + z, 0);
    return this.addMesh(group, geometry, material, options);
  }

  /** Face do módulo voltada para o corredor (lado com mais espaço livre). */
  private aisleFace(module: LayoutModule): Side {
    return module.y + module.width / 2 < this.data.interior.width / 2 ? 'right' : 'left';
  }

  /** Painel de porta numa face lateral do módulo, entre x0 e x1 e entre z0 e z1. */
  private frontPanel(group: Group, module: LayoutModule, face: Side, x0: number, x1: number, z0: number, z1: number, material: Material, depth = 0.012) {
    const y = face === 'right' ? module.y + module.width : module.y - depth;
    this.interiorBox(group, material, x0, y, z0, x1 - x0, depth, z1 - z0);
  }

  /** Cômodo: paredes finas nas faces que não encostam na célula, com vão de porta. */
  private buildRoom(group: Group, module: LayoutModule, material: Material) {
    const { length: interiorLength, width: interiorWidth } = this.data.interior;
    const t = 0.02;
    const near = (a: number, b: number) => Math.abs(a - b) < 0.01;
    const { x, y, z, length, width, height } = module;
    const doorHeight = Math.min(1.85, height);
    const faces = [
      { side: 'front', skip: near(x, 0), along: [y, width] as const, at: (from: number, span: number, h0: number, h: number) => this.interiorBox(group, material, x, from, z + h0, t, span, h) },
      { side: 'rear', skip: near(x + length, interiorLength), along: [y, width] as const, at: (from: number, span: number, h0: number, h: number) => this.interiorBox(group, material, x + length - t, from, z + h0, t, span, h) },
      { side: 'left', skip: near(y, 0), along: [x, length] as const, at: (from: number, span: number, h0: number, h: number) => this.interiorBox(group, material, from, y, z + h0, span, t, h) },
      { side: 'right', skip: near(y + width, interiorWidth), along: [x, length] as const, at: (from: number, span: number, h0: number, h: number) => this.interiorBox(group, material, from, y + width - t, z + h0, span, t, h) },
    ];
    for (const face of faces) {
      if (face.skip) continue;
      const [start, span] = face.along;
      const door = module.door?.side === face.side ? module.door : undefined;
      if (!door) {
        face.at(start, span, 0, height);
        continue;
      }
      if (door.offset > 0.005) face.at(start, door.offset, 0, height);
      const after = door.offset + door.width;
      if (span - after > 0.005) face.at(start + after, span - after, 0, height);
      face.at(start + door.offset, door.width, doorHeight, height - doorHeight);
    }
  }
}

function isShown(object: Object3D | null): boolean {
  for (let current = object; current; current = current.parent) if (!current.visible) return false;
  return true;
}

/**
 * Altura do corte "Sem teto" acima do piso: 3 cm abaixo do móvel suspenso mais baixo da célula,
 * para nunca coincidir com a face inferior dos armários aéreos (evita o pontilhado de z-fighting).
 */
function cellCutHeight(data: ModelData) {
  const hanging = data.layouts.flatMap((layout) => layout.modules)
    .filter((module) => module.x >= 0 && module.z >= 1.2)
    .map((module) => module.z);
  return hanging.length > 0 ? Math.min(...hanging) - 0.03 : 1.5;
}
