import {
  BoxGeometry, BufferGeometry, CircleGeometry, Color, CylinderGeometry, DirectionalLight, DoubleSide,
  EdgesGeometry, ExtrudeGeometry, Float32BufferAttribute, FrontSide, Group, HemisphereLight, LineBasicMaterial,
  LineSegments, Mesh, MeshStandardMaterial, PCFShadowMap, PerspectiveCamera, Plane,
  Raycaster, Scene, Shape, ShapeGeometry, TOUCH, TorusGeometry, Vector2, Vector3, WebGLRenderer, Path,
  type Material, type Object3D,
} from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { MODULE_COLORS } from '../lib/motorhomeLayout.mjs';

type ModuleKind = keyof typeof MODULE_COLORS;
type ViewMode = 'exterior' | 'roof' | 'wall';
type Side = 'left' | 'right';
type ClipGroup = 'cell' | 'cab' | false;

interface Exterior {
  length: number; width: number; height: number; cab_length: number; cell_length: number;
  cab_width: number; cab_height: number; front_axle: number; wheelbase: number; wheel_radius: number;
  skirt_bottom: number; cell_bottom: number; stripe?: { bottom: number; top: number };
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
interface Opening { kind: 'window' | 'door' | 'hatch' | 'vent'; side: Side | 'rear'; along: number; bottom: number; width: number; height: number }
interface Fixture { kind: 'solar_panel' | 'roof_vent' | 'awning' | 'ladder'; x: number; y: number; z: number; length: number; width: number; height: number }
interface LayoutModule {
  module_id: string; kind: ModuleKind; x: number; y: number; z: number;
  length: number; width: number; height: number;
  backrest?: 'front' | 'rear' | 'left' | 'right';
  facing?: 'front' | 'rear';
  corner?: 'front-left' | 'front-right' | 'rear-left' | 'rear-right';
  door?: { side: 'front' | 'rear' | 'left' | 'right'; offset: number; width: number };
}
export interface ModelData {
  exterior: Exterior; interior: Interior; openings: Opening[]; fixtures: Fixture[];
  layouts: { layout_id: string; modules: LayoutModule[] }[];
}
interface BoxOptions { edges?: boolean; pick?: boolean }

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
};
const HIGHLIGHT = new Color('#00afef');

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
  host.append(renderer.domElement);

  const scene = new Scene();
  scene.background = new Color(COLORS.background);
  scene.add(new HemisphereLight(0xffffff, 0xb9b2a6, 2.1));
  const sun = new DirectionalLight(0xffffff, 1.9);
  sun.position.set(-4, 8, 5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 25 });
  sun.shadow.bias = -0.0005;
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
  private readonly edgeMaterial = new LineBasicMaterial({ color: 0x282829, transparent: true, opacity: 0.22 });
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
    this.clipped.cell.push(this.edgeMaterial);

    this.buildGround();
    this.buildCab();
    this.buildCell();
    this.buildOpenings();
    this.buildFixtures();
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
    for (const material of this.currentModule?.materials ?? []) material.emissive.setRGB(0, 0, 0);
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

  private material(color: string, options: { clip?: ClipGroup; side?: Side; double?: boolean; opacity?: number } = {}) {
    const opacity = options.opacity ?? 1;
    const material = new MeshStandardMaterial({
      color,
      roughness: 0.8,
      metalness: 0,
      side: options.double ? DoubleSide : FrontSide,
      transparent: opacity < 1,
      opacity,
      depthWrite: opacity === 1,
    });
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
    const single = Array.isArray(material) ? undefined : material;
    mesh.castShadow = !single || single.opacity === 1;
    parent.add(mesh);
    if (options.edges !== false) mesh.add(new LineSegments(new EdgesGeometry(geometry, 30), this.edgeMaterial));
    if (options.pick !== false) {
      if (this.collectingId) mesh.userData.moduleId = this.collectingId;
      this.pickables.push(mesh);
    }
    return mesh;
  }

  /** Caixa em coordenadas externas: x a partir da frente, y a partir da esquerda, h a partir do solo. */
  private box(parent: Object3D, material: Material, x: number, y: number, h: number, length: number, width: number, height: number, options: BoxOptions = {}) {
    const mesh = this.addMesh(parent, new BoxGeometry(length, height, width), material, options);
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
    const ground = new Mesh(new CircleGeometry(9, 64), new MeshStandardMaterial({ color: COLORS.ground, roughness: 1 }));
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.root.add(ground);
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

    const body = this.material(cabColor, { clip: 'cab' });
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
      const panel = this.addMesh(this.root, new ShapeGeometry(sideShape, 12), this.material(cabColor, { clip: 'cab', side, double: true }));
      panel.position.set(-e.length / 2, 0, z);
      const glass = this.material(COLORS.glass, { clip: 'cab', side, double: true, opacity: 0.4 });
      for (const pane of panes) {
        const mesh = this.addMesh(this.root, new ShapeGeometry(new Shape(pane)), glass, { edges: false });
        mesh.position.set(-e.length / 2, 0, z + Math.sign(z) * 0.004);
      }
    }

    const shield = this.material(COLORS.glass, { clip: 'cab', opacity: 0.4 });
    this.slab(shield, p.shieldBase, p.shieldTop, e.width / 2, e.cab_width - 0.12, 0.012, { edges: false });
    for (const y of [left + 0.03, right - 0.03]) this.slab(body, p.shieldBase, p.shieldTop, y, 0.06, 0.03);
    // Teto da cabine preenchido até a base da alcova, sem vão entre as duas.
    this.box(this.root, body, p.shieldTop[0], left, e.cab_height - 0.04, cabRear - p.shieldTop[0], e.cab_width, e.alcove_bottom - e.cab_height + 0.04);
    this.box(this.root, this.material(COLORS.cabFloor, { clip: 'cab' }), dash, left + 0.02, e.cab_floor - 0.04, cabRear - dash, e.cab_width - 0.04, 0.04, { edges: false });

    const dark = this.material(COLORS.dashboard, { clip: 'cab' });
    const dashBottom = p.dashTop - 0.53;
    this.box(this.root, dark, p.shieldBase[0] + 0.18, left + 0.03, dashBottom, dash + 0.06 - p.shieldBase[0] - 0.18, e.cab_width - 0.06, p.dashTop + 0.012 - dashBottom);
    const driverY = left + 0.42;
    const wheel = new Group();
    const ring = this.addMesh(wheel, new TorusGeometry(0.19, 0.018, 8, 32), dark, { edges: false });
    ring.rotation.y = Math.PI / 2;
    this.addMesh(wheel, new CylinderGeometry(0.04, 0.04, 0.05, 12), dark, { edges: false }).rotation.z = Math.PI / 2;
    wheel.position.copy(this.point(dash + 0.14, p.dashTop - 0.17, driverY));
    wheel.rotation.z = 0.55;
    this.root.add(wheel);
    this.box(this.root, dark, dash + 0.02, e.width / 2 - 0.08, dashBottom, 0.03, 0.03, 0.22, { edges: false });

    const trim = this.material(COLORS.bumper, { clip: false });
    const { bumper } = p;
    const split = bumper.bottom + (bumper.top - bumper.bottom) * 0.4;
    this.box(this.root, trim, -0.02, left - 0.02, split, 0.26, e.cab_width + 0.04, bumper.top - split);
    this.box(this.root, this.material(COLORS.bumperLow, { clip: false }), 0, left + 0.05, bumper.bottom, 0.22, e.cab_width - 0.1, split - bumper.bottom);
    const slots = this.material(COLORS.trim, { clip: false });
    for (const h of [split + 0.08, split + 0.18]) this.box(this.root, slots, -0.03, e.width / 2 - 0.5, h, 0.02, 1.0, 0.04, { edges: false });
    this.box(this.root, slots, -0.012, left + 0.5, p.lights - 0.06, 0.03, e.cab_width - 1.0, 0.04, { edges: false });
    const lamp = this.material(COLORS.light, { clip: false });
    const indicator = this.material(COLORS.indicator, { clip: false });
    for (const [y, outer] of [[left + 0.04, left - 0.004], [right - 0.48, right - 0.006]] as const) {
      this.box(this.root, lamp, -0.004, y, p.lights, 0.05, 0.44, 0.15);
      this.box(this.root, indicator, 0.05, outer, p.lights + 0.01, 0.1, 0.01, 0.1, { edges: false });
    }
    for (const y of [left + 0.35, left + 0.95]) this.box(this.root, dark, p.shieldBase[0] + 0.02, y, p.shieldBase[1] + 0.01, 0.03, 0.48, 0.015, { edges: false });
    const mirrorX = p.shieldBase[0] + 0.31;
    const mirrorH = p.shieldBase[1] - 0.04;
    const doors = p.doorLines.slice(1).map((end, index) => [p.doorLines[index], end] as const);
    for (const [mirror, arm, handle, step] of [
      [left - 0.22, left - 0.14, left - 0.01, left - 0.05],
      [right + 0.06, right, right, right - 0.01],
    ] as const) {
      this.box(this.root, trim, mirrorX, mirror, mirrorH, 0.08, 0.16, 0.31);
      this.box(this.root, trim, mirrorX + 0.05, arm, mirrorH + 0.12, 0.03, 0.14, 0.03, { edges: false });
      for (const [start, end] of doors) {
        this.box(this.root, dark, end - 0.18, handle, p.handleHeight, 0.12, 0.01, 0.03, { edges: false });
        this.box(this.root, trim, start + 0.03, step, p.stepHeight, end - start - 0.06, 0.06, 0.06, { edges: false });
      }
    }
    const seam = this.material(COLORS.frame, { clip: 'cab' });
    for (const [index, x] of p.doorLines.entries()) {
      const top = index === 0 ? p.shieldBase[1] : e.cab_height - 0.06;
      for (const y of [left - 0.003, right - 0.003]) this.box(this.root, seam, x, y, bottom + 0.12, 0.01, 0.006, top - bottom - 0.12, { edges: false });
    }
    this.buildWheels();
  }

  private buildWheels() {
    const e = this.data.exterior;
    const tire = this.material(COLORS.tire, { clip: false });
    const rim = this.material(COLORS.rim, { clip: false });
    const hub = this.material(COLORS.hub, { clip: false });
    const track = e.cab_width / 2 - 0.14;
    for (const x of [e.front_axle, e.front_axle + e.wheelbase]) {
      for (const sign of [1, -1]) {
        const wheel = this.addMesh(this.root, new CylinderGeometry(e.wheel_radius, e.wheel_radius, 0.2, 32), tire, { edges: false, pick: false });
        wheel.rotation.x = Math.PI / 2;
        wheel.position.set(x - e.length / 2, e.wheel_radius, sign * track);
        for (const [radius, offset, material] of [[e.wheel_radius * 0.58, 0.105, rim], [e.wheel_radius * 0.21, 0.115, hub]] as const) {
          const disc = this.addMesh(this.root, new CylinderGeometry(radius, radius, 0.012, 24), material, { edges: false, pick: false });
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

    this.addMesh(this.root, this.cellPerimeter(shape), this.material(cellColor, { double: true }));
    for (const side of ['left', 'right'] as const) {
      const wall = this.addMesh(this.root, new ShapeGeometry(shape, 16), this.material(cellColor, { side, double: true }), { edges: false });
      wall.position.set(-e.length / 2, 0, side === 'left' ? e.width / 2 : -e.width / 2);
    }
    // Faixas da parede frontal da célula fora da largura da cabine e acima do teto dela.
    const front = this.material(cellColor, { double: true });
    const margin = (e.width - e.cab_width) / 2;
    for (const y of [0, e.width - margin]) this.box(this.root, front, e.cab_length - 0.01, y, e.cell_bottom, 0.02, margin, e.alcove_bottom - e.cell_bottom, { edges: false });
    this.box(this.root, front, e.cab_length - 0.12, margin, e.cab_height, 0.13, e.cab_width, e.alcove_bottom - e.cab_height, { edges: false });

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
    this.extrude(skirt, e.width - 0.02, this.material(trimColor, { clip: false }));

    if (e.stripe) {
      const height = e.stripe.top - e.stripe.bottom;
      for (const side of ['left', 'right'] as const) {
        const y = side === 'left' ? -0.006 : e.width - 0.006;
        this.box(this.root, this.material(trimColor, { side }), e.cab_length, y, e.stripe.bottom, e.cell_length, 0.012, height, { edges: false });
      }
      this.box(this.root, this.material(trimColor), e.length - 0.006, 0, e.stripe.bottom, 0.012, e.width, height, { edges: false });
    }

    const tail = this.material(COLORS.tail, { clip: false });
    const bumperTop = e.skirt_bottom + 0.29;
    this.box(this.root, this.material(COLORS.bumper, { clip: false }), e.length - 0.1, 0.02, bumperTop - 0.32, 0.16, e.width - 0.04, 0.32);
    this.box(this.root, tail, e.length + 0.055, 0.12, bumperTop - 0.24, 0.01, 0.3, 0.14, { edges: false });
    this.box(this.root, tail, e.length + 0.055, e.width - 0.42, bumperTop - 0.24, 0.01, 0.3, 0.14, { edges: false });

    const interior = this.data.interior;
    this.box(this.root, this.material(COLORS.floor), interior.originX, e.wall_thickness, e.cell_bottom, interior.length, interior.width, e.floor_height - e.cell_bottom - 0.001, { edges: false });
  }

  private buildOpenings() {
    const e = this.data.exterior;
    const panel = e.colors?.cell ?? COLORS.panel;
    const palette: Record<Opening['kind'], string> = { window: COLORS.window, door: panel, hatch: panel, vent: panel };
    for (const opening of this.data.openings) {
      const side = opening.side === 'rear' ? undefined : opening.side;
      const frame = this.material(COLORS.frame, { side });
      const fill = this.material(palette[opening.kind], { side });
      const inset = Math.min(0.03, opening.width / 6, opening.height / 6);
      if (opening.side === 'rear') {
        const y = opening.along;
        this.box(this.root, frame, e.length - 0.008, y, opening.bottom, 0.016, opening.width, opening.height, { edges: false });
        this.box(this.root, fill, e.length - 0.006, y + inset, opening.bottom + inset, 0.024, opening.width - 2 * inset, opening.height - 2 * inset, { edges: false });
      } else {
        const outer = opening.side === 'left' ? -0.008 : e.width - 0.008;
        const inner = opening.side === 'left' ? -0.012 : e.width - 0.012;
        this.box(this.root, frame, opening.along, outer, opening.bottom, opening.width, 0.016, opening.height, { edges: false });
        this.box(this.root, fill, opening.along + inset, inner, opening.bottom + inset, opening.width - 2 * inset, 0.024, opening.height - 2 * inset, { edges: false });
      }
    }
  }

  private buildFixtures() {
    for (const fixture of this.data.fixtures) {
      if (fixture.kind === 'ladder') {
        const rail = this.material(COLORS.frame, { clip: false });
        for (const y of [fixture.y, fixture.y + fixture.width - 0.03]) {
          this.box(this.root, rail, fixture.x, y, fixture.z, fixture.length, 0.03, fixture.height, { edges: false });
        }
        for (let h = fixture.z + 0.2; h < fixture.z + fixture.height; h += 0.3) {
          this.box(this.root, rail, fixture.x + fixture.length - 0.03, fixture.y, h, 0.03, fixture.width, 0.025, { edges: false });
        }
        continue;
      }
      const color = fixture.kind === 'solar_panel' ? COLORS.solar : fixture.kind === 'awning' ? COLORS.awning : COLORS.light;
      const side = fixture.kind === 'awning' && fixture.y >= this.data.exterior.width / 2 ? 'right' : undefined;
      this.box(this.root, this.material(color, { side }), fixture.x, fixture.y, fixture.z, fixture.length, fixture.width, fixture.height);
    }
  }

  private buildModule(group: Group, layoutId: string, module: LayoutModule) {
    const materials: MeshStandardMaterial[] = [];
    this.collecting = materials;
    this.collectingId = module.module_id;
    // Alcova: sem corte; cabine: corte próprio, acima dos bancos.
    const clip: ClipGroup = module.x >= 0 ? 'cell' : module.z >= this.data.interior.alcoveFloor ? false : 'cab';
    const color = (value: string) => this.material(value, { clip, double: true });
    const main = color(MODULE_COLORS[module.kind]);
    const { x, y, z, length, width, height } = module;
    const box = (material: Material, bx: number, by: number, bz: number, bl: number, bw: number, bh: number, options: BoxOptions = {}) =>
      this.interiorBox(group, material, bx, by, bz, bl, bw, bh, options);

    switch (module.kind) {
      case 'seat': {
        const seatHeight = Math.min(0.45, height);
        const back = 0.12;
        let seat = { x, y, length, width };
        let rest = { x, y, length, width };
        if (module.backrest === 'left') { seat = { ...seat, y: y + back, width: width - back }; rest = { ...rest, width: back }; }
        if (module.backrest === 'right') { seat = { ...seat, width: width - back }; rest = { ...rest, y: y + width - back, width: back }; }
        if (module.backrest === 'front') { seat = { ...seat, x: x + back, length: length - back }; rest = { ...rest, length: back }; }
        if (module.backrest === 'rear') { seat = { ...seat, length: length - back }; rest = { ...rest, x: x + length - back, length: back }; }
        box(color(COLORS.wood), seat.x, seat.y, z, seat.length, seat.width, seatHeight - 0.12);
        box(main, seat.x, seat.y, z + seatHeight - 0.12, seat.length, seat.width, 0.12);
        if (module.backrest) box(color(COLORS.backrest), rest.x, rest.y, z, rest.length, rest.width, height);
        break;
      }
      case 'cab_seat': {
        const fabric = color(COLORS.seatFabric);
        const towardRear = module.facing === 'rear';
        const backX = towardRear ? x : x + length - 0.12;
        const cushionX = towardRear ? x + 0.12 : x;
        box(color(COLORS.dashboard), x + 0.08, y + 0.08, z, length - 0.16, width - 0.16, 0.3);
        box(fabric, cushionX, y, z + 0.3, length - 0.12, width, 0.14);
        box(main, backX, y, z + 0.3, 0.12, width, height - 0.48);
        box(fabric, backX, y + width / 2 - 0.13, z + height - 0.18, 0.1, 0.26, 0.18);
        break;
      }
      case 'table': {
        box(main, x, y, z + height - 0.03, length, width, Math.min(0.03, height));
        const leg = this.addMesh(group, new CylinderGeometry(0.025, 0.025, z, 12), color('#7a7570'), { edges: false });
        leg.position.copy(this.point(this.data.interior.originX + x + length / 2, this.data.exterior.floor_height + z / 2, this.data.exterior.wall_thickness + y + width / 2));
        break;
      }
      case 'kitchen': {
        const top = 0.03;
        box(main, x, y, z, length, width, height - top);
        box(color('#ddd6c8'), x, y, z + height - top, length, width, top);
        box(color(COLORS.hob), x + 0.05, y + 0.08, z + height, 0.32, 0.34, 0.008, { edges: false });
        box(color(COLORS.steel), x + length - 0.42, y + 0.08, z + height, 0.36, 0.32, 0.008, { edges: false });
        // Geladeira na parte traseira; à frente, coluna com gaveta e porta, como nas fotos.
        const face = this.aisleFace(module);
        const fridgeWidth = Math.min(0.55, length * 0.6);
        const split = x + length - fridgeWidth;
        const bottom = z + 0.06;
        const panelTop = z + height - top - 0.03;
        const drawerBottom = panelTop - 0.14;
        const door = color(COLORS.doorPanel);
        const knob = color(COLORS.hob);
        this.frontPanel(group, module, face, x + 0.03, split - 0.02, drawerBottom, panelTop, door);
        this.frontPanel(group, module, face, x + 0.03, split - 0.02, bottom, drawerBottom - 0.025, door);
        const knobX = (x + split) / 2 - 0.015;
        this.frontPanel(group, module, face, knobX, knobX + 0.03, drawerBottom + 0.055, drawerBottom + 0.085, knob, 0.024);
        this.frontPanel(group, module, face, knobX, knobX + 0.03, drawerBottom - 0.12, drawerBottom - 0.09, knob, 0.024);
        this.frontPanel(group, module, face, split + 0.01, x + length - 0.02, bottom, panelTop - 0.07, color(COLORS.fridge));
        this.frontPanel(group, module, face, split + 0.01, x + length - 0.02, panelTop - 0.065, panelTop, knob);
        break;
      }
      case 'cabinet': {
        box(main, x, y, z, length, width, height);
        const face = this.aisleFace(module);
        const count = Math.max(1, Math.round(length / 0.5));
        const step = length / count;
        const door = color(COLORS.doorPanel);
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
        box(color('#e2e2de'), x + 0.03, y + 0.03, z + height - 0.06, seatLength - 0.03, width - 0.06, 0.04);
        box(main, x + seatLength + 0.02, y, z + height - 0.06, length - seatLength - 0.02, width, 0.06);
        break;
      }
      case 'washbasin':
        if (module.corner) {
          this.cornerPrism(group, module, color(COLORS.bathroomCabinet), 0, 1, z, height - 0.06);
          this.cornerPrism(group, module, main, 0, 1, z + height - 0.06, 0.06);
          this.cornerPrism(group, module, color(COLORS.steel), 0.1, 0.68, z + height, 0.006, { edges: false });
          break;
        }
        box(color(COLORS.bathroomCabinet), x, y, z, length, width, height - 0.06);
        box(main, x, y, z + height - 0.06, length, width, 0.06);
        box(color(COLORS.steel), x + 0.08, y + 0.08, z + height, length - 0.16, width - 0.14, 0.006, { edges: false });
        break;
      case 'bed':
        box(main, x, y, z, length, width, height - 0.05);
        box(color('#e6ecef'), x + 0.02, y + 0.02, z + height - 0.05, length - 0.04, width - 0.04, 0.05);
        break;
      default:
        box(main, x, y, z, length, width, height);
    }
    this.collecting = undefined;
    this.collectingId = undefined;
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
    this.interiorBox(group, material, x0, y, z0, x1 - x0, depth, z1 - z0, { edges: false });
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
