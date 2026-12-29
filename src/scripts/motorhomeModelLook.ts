// Texturas geradas em canvas e acabamentos de materiais do modelo 3D (sem arquivos de imagem).
import {
  CanvasTexture, Color, DoubleSide, Float32BufferAttribute, FrontSide, MeshPhysicalMaterial, MeshStandardMaterial,
  RepeatWrapping, SRGBColorSpace, type BufferGeometry, type Texture,
} from 'three';

export type Finish =
  | 'plain' | 'paint' | 'body' | 'glass' | 'metal' | 'chrome' | 'rubber' | 'plastic' | 'ceramic'
  | 'wood' | 'laminate' | 'fabric' | 'floor' | 'wall' | 'mirror' | 'curtain' | 'light' | 'ground';

interface FinishSpec {
  roughness: number;
  metalness?: number;
  clearcoat?: number;
  clearcoatRoughness?: number;
  texture?: () => Texture;
  /** Tamanho, em metros, coberto por uma repetição da textura. */
  scale?: number;
  emissive?: string;
  envMapIntensity?: number;
}

const cache = new Map<string, Texture>();

function canvasTexture(key: string, size: number, draw: (context: CanvasRenderingContext2D, size: number) => void) {
  const cached = cache.get(key);
  if (cached) return cached;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas 2D indisponível para gerar texturas.');
  draw(context, size);
  const texture = new CanvasTexture(canvas);
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  cache.set(key, texture);
  return texture;
}

// Gerador pseudoaleatório determinístico, para as texturas não mudarem a cada carregamento.
function random(seed: number) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

function noise(context: CanvasRenderingContext2D, size: number, amount: number, seed: number, dot = 1) {
  const next = random(seed);
  for (let i = 0; i < size * size * amount; i += 1) {
    const shade = Math.floor(next() * 255);
    context.fillStyle = `rgba(${shade},${shade},${shade},${0.05 + next() * 0.06})`;
    context.fillRect(next() * size, next() * size, dot, dot);
  }
}

const textures = {
  // Madeira clara (bétula): veios horizontais suaves; a cor final vem da cor do material.
  wood: () => canvasTexture('wood', 512, (c, s) => {
    c.fillStyle = '#ffffff';
    c.fillRect(0, 0, s, s);
    const next = random(7);
    for (let i = 0; i < 90; i += 1) {
      const y = next() * s;
      c.strokeStyle = `rgba(120,85,45,${0.04 + next() * 0.08})`;
      c.lineWidth = 0.6 + next() * 2.2;
      c.beginPath();
      c.moveTo(0, y);
      for (let x = 0; x <= s; x += 32) c.lineTo(x, y + Math.sin(x / (40 + next() * 60) + i) * 3);
      c.stroke();
    }
    noise(c, s, 0.08, 11);
  }),
  // Tacos em espinha simplificada, como o piso do Ducato.
  floor: () => canvasTexture('floor', 512, (c, s) => {
    const next = random(3);
    const tile = s / 4;
    for (let row = 0; row < 4; row += 1) {
      for (let col = 0; col < 4; col += 1) {
        const tone = 225 + Math.floor(next() * 30);
        c.fillStyle = `rgb(${tone},${tone - 8},${tone - 22})`;
        c.fillRect(col * tile, row * tile, tile, tile);
        const vertical = (row + col) % 2 === 0;
        for (let k = 1; k < 4; k += 1) {
          c.strokeStyle = 'rgba(90,55,25,0.25)';
          c.lineWidth = 2;
          c.beginPath();
          if (vertical) { c.moveTo(col * tile + (k * tile) / 4, row * tile); c.lineTo(col * tile + (k * tile) / 4, (row + 1) * tile); }
          else { c.moveTo(col * tile, row * tile + (k * tile) / 4); c.lineTo((col + 1) * tile, row * tile + (k * tile) / 4); }
          c.stroke();
        }
        c.strokeStyle = 'rgba(70,40,20,0.45)';
        c.strokeRect(col * tile + 1, row * tile + 1, tile - 2, tile - 2);
      }
    }
    noise(c, s, 0.1, 5);
  }),
  // Trama de tecido para almofadas, colchões e bancos.
  fabric: () => canvasTexture('fabric', 256, (c, s) => {
    c.fillStyle = '#ffffff';
    c.fillRect(0, 0, s, s);
    for (let i = 0; i < s; i += 3) {
      c.fillStyle = 'rgba(0,0,0,0.05)';
      c.fillRect(i, 0, 1, s);
      c.fillRect(0, i, s, 1);
    }
    noise(c, s, 0.3, 17);
  }),
  // Revestimento interno levemente texturizado.
  wall: () => canvasTexture('wall', 256, (c, s) => {
    c.fillStyle = '#ffffff';
    c.fillRect(0, 0, s, s);
    noise(c, s, 0.45, 23, 2);
  }),
  // Cortina clara com pequenas flores em laranja, vermelho e verde.
  curtain: () => canvasTexture('curtain', 256, (c, s) => {
    c.fillStyle = '#f2ece0';
    c.fillRect(0, 0, s, s);
    const next = random(29);
    const colors = ['#d9622b', '#b83a2a', '#e8a33a', '#6f7d4a'];
    for (let i = 0; i < 70; i += 1) {
      const x = next() * s;
      const y = next() * s;
      c.fillStyle = colors[i % colors.length];
      for (let petal = 0; petal < 5; petal += 1) {
        const angle = (petal / 5) * Math.PI * 2;
        c.beginPath();
        c.arc(x + Math.cos(angle) * 4, y + Math.sin(angle) * 4, 3, 0, Math.PI * 2);
        c.fill();
      }
      c.strokeStyle = '#6f7d4a';
      c.lineWidth = 1.2;
      c.beginPath();
      c.moveTo(x, y + 5);
      c.lineTo(x + (next() - 0.5) * 10, y + 18);
      c.stroke();
    }
  }),
  // Asfalto claro para o chão da cena.
  ground: () => canvasTexture('asphalt', 512, (c, s) => {
    // Asfalto: base cinza-escura, manchas suaves de desgaste e grãos claros e escuros;
    // desenha nas bordas opostas para repetir sem emenda.
    const next = random(73);
    c.fillStyle = '#5b5d5f';
    c.fillRect(0, 0, s, s);
    const wrapped = (draw: (x: number, y: number) => void, x: number, y: number) => {
      for (const dx of [-s, 0, s]) for (const dy of [-s, 0, s]) draw(x + dx, y + dy);
    };
    for (let i = 0; i < 30; i += 1) {
      const x = next() * s;
      const y = next() * s;
      const r = 40 + next() * 90;
      const light = next() > 0.5;
      wrapped((px, py) => {
        const gradient = c.createRadialGradient(px, py, 0, px, py, r);
        gradient.addColorStop(0, light ? 'rgba(130,132,134,0.22)' : 'rgba(40,42,44,0.22)');
        gradient.addColorStop(1, 'rgba(0,0,0,0)');
        c.fillStyle = gradient;
        c.fillRect(px - r, py - r, 2 * r, 2 * r);
      }, x, y);
    }
    for (let i = 0; i < 26000; i += 1) {
      const x = next() * s;
      const y = next() * s;
      const shade = next() > 0.55 ? 140 + Math.floor(next() * 70) : 30 + Math.floor(next() * 35);
      const size = 0.8 + next() * 1.6;
      c.fillStyle = `rgba(${shade},${shade},${shade + 3},${0.25 + next() * 0.45})`;
      wrapped((px, py) => c.fillRect(px, py, size, size), x, y);
    }
  }),
};

const FINISHES: Record<Finish, FinishSpec> = {
  plain: { roughness: 0.8 },
  paint: { roughness: 0.32, clearcoat: 0.8, clearcoatRoughness: 0.12 },
  body: { roughness: 0.45, clearcoat: 0.35, clearcoatRoughness: 0.3 },
  glass: { roughness: 0.04, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.4 },
  metal: { roughness: 0.32, metalness: 0.9 },
  chrome: { roughness: 0.12, metalness: 1 },
  rubber: { roughness: 0.92 },
  plastic: { roughness: 0.55 },
  ceramic: { roughness: 0.18, clearcoat: 0.6, clearcoatRoughness: 0.1 },
  wood: { roughness: 0.62, texture: textures.wood, scale: 0.8 },
  laminate: { roughness: 0.35, texture: textures.wood, scale: 1.4 },
  fabric: { roughness: 0.95, texture: textures.fabric, scale: 0.25 },
  floor: { roughness: 0.5, texture: textures.floor, scale: 0.6 },
  wall: { roughness: 0.75, texture: textures.wall, scale: 0.5 },
  mirror: { roughness: 0.02, metalness: 1, envMapIntensity: 1.6 },
  curtain: { roughness: 0.95, texture: textures.curtain, scale: 0.35 },
  light: { roughness: 0.4, emissive: '#fff6e0' },
  ground: { roughness: 1, texture: textures.ground, scale: 2.5 },
};

export function createFinishMaterial(color: string, finish: Finish, options: { opacity: number; double: boolean }) {
  const spec = FINISHES[finish];
  const physical = spec.clearcoat !== undefined;
  const base = {
    color: new Color(color),
    roughness: spec.roughness,
    metalness: spec.metalness ?? 0,
    side: options.double ? DoubleSide : FrontSide,
    transparent: options.opacity < 1,
    opacity: options.opacity,
    depthWrite: options.opacity === 1,
    map: spec.texture?.() ?? null,
    envMapIntensity: spec.envMapIntensity ?? 1,
  };
  const material = physical
    ? new MeshPhysicalMaterial({ ...base, clearcoat: spec.clearcoat, clearcoatRoughness: spec.clearcoatRoughness ?? 0.2 })
    : new MeshStandardMaterial(base);
  if (spec.emissive) {
    material.emissive.set(spec.emissive);
    material.emissiveIntensity = 0.9;
  }
  material.userData.finish = finish;
  material.userData.textureScale = spec.scale ?? 1;
  material.userData.baseEmissive = material.emissive.clone();
  return material;
}

/**
 * Recalcula as coordenadas de textura em metros, projetando cada vértice no plano da face
 * (eixo dominante da normal). Assim a textura mantém a mesma escala em peças de tamanhos diferentes.
 */
export function applyWorldUVs(geometry: BufferGeometry, scale: number) {
  const position = geometry.getAttribute('position');
  if (!geometry.getAttribute('normal')) geometry.computeVertexNormals();
  const normal = geometry.getAttribute('normal');
  const uvs = new Float32Array(position.count * 2);
  for (let i = 0; i < position.count; i += 1) {
    const [nx, ny, nz] = [Math.abs(normal.getX(i)), Math.abs(normal.getY(i)), Math.abs(normal.getZ(i))];
    const [px, py, pz] = [position.getX(i), position.getY(i), position.getZ(i)];
    const [u, v] = nx >= ny && nx >= nz ? [pz, py] : ny >= nz ? [px, pz] : [px, py];
    uvs[i * 2] = u / scale;
    uvs[i * 2 + 1] = v / scale;
  }
  geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
}

/** Textura de sombra suave: retângulo escuro com bordas desfocadas, para sombras de contato. */
export function softShadowTexture() {
  return canvasTexture('soft-shadow', 128, (c, s) => {
    c.clearRect(0, 0, s, s);
    const gradient = c.createRadialGradient(s / 2, s / 2, s * 0.12, s / 2, s / 2, s * 0.5);
    gradient.addColorStop(0, 'rgba(0,0,0,1)');
    gradient.addColorStop(0.55, 'rgba(0,0,0,0.75)');
    gradient.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = gradient;
    c.fillRect(0, 0, s, s);
  });
}

/** Faixa de sombra que escurece o encontro entre piso e parede (simula oclusão ambiente). */
export function edgeShadowTexture() {
  return canvasTexture('edge-shadow', 64, (c, s) => {
    const gradient = c.createLinearGradient(0, 0, 0, s);
    gradient.addColorStop(0, 'rgba(0,0,0,1)');
    gradient.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = gradient;
    c.fillRect(0, 0, s, s);
  });
}

/** Céu em degradê para o fundo da cena. */
export function skyTexture() {
  return canvasTexture('sky', 256, (c, s) => {
    const gradient = c.createLinearGradient(0, 0, 0, s);
    gradient.addColorStop(0, '#cddbe4');
    gradient.addColorStop(0.62, '#eef0ee');
    gradient.addColorStop(1, '#f5f2ed');
    c.fillStyle = gradient;
    c.fillRect(0, 0, s, s);
  });
}

/** Decalque com texto, como o nome do modelo do camper. */
export function textDecalTexture(text: string, color: string) {
  return canvasTexture(`text:${text}:${color}`, 512, (c, s) => {
    c.clearRect(0, 0, s, s);
    c.fillStyle = color;
    // O texto ocupa toda a largura do decalque, como nos adesivos originais.
    const font = (size: number) => `700 ${size}px "Trebuchet MS", Verdana, sans-serif`;
    c.font = font(100);
    c.font = font(Math.floor((100 * s * 0.98) / c.measureText(text).width));
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(text, s / 2, s / 2);
  });
}

/** Decalque gráfico de faixas diagonais com contorno, como o logotipo laranja da alcova. */
export function stripesDecalTexture(color: string) {
  return canvasTexture(`stripes:${color}`, 256, (c, s) => {
    c.clearRect(0, 0, s, s);
    c.lineCap = 'round';
    for (const [offset, width] of [[-0.14, 0.13], [0.12, 0.13]] as const) {
      c.save();
      c.translate(s / 2 + offset * s, s / 2);
      c.rotate(-Math.PI / 5);
      c.fillStyle = color;
      c.fillRect(-s * 0.42, -(width * s) / 2, s * 0.84, width * s);
      c.restore();
    }
    c.strokeStyle = color;
    c.lineWidth = s * 0.025;
    c.strokeRect(s * 0.2, s * 0.24, s * 0.5, s * 0.5);
  });
}
