// Modelo 3D simplificado do layout do motorhome: validação geométrica e medidas derivadas.
// Sistemas de coordenadas (em metros), documentados em docs/motorhome-projects.pt-BR.md:
// - externo: x a partir da frente do veículo, y a partir do lado esquerdo, alturas a partir do solo;
// - interno: x a partir da parede frontal interna da célula (negativo na alcova e na cabine),
//   y a partir da parede esquerda interna e z a partir do piso interno.

const EPSILON = 0.005;
const CAB_PANEL = 0.03;
const CAB_ROOF = 0.05;

export const MODULE_COLORS = {
  bed: '#d5dee3',
  seat: '#d6cbb8',
  table: '#ecebe6',
  kitchen: '#caa46e',
  cabinet: '#c8a16a',
  bathroom: '#b9bec1',
  appliance: '#2f2f30',
  toilet: '#f2f2ef',
  washbasin: '#e9e7df',
  shower_tray: '#7d8589',
  cab_seat: '#6b6f74',
  mirror: '#cfdde4',
  partition: '#c8a16a',
};

/** Tipos que formam cômodos: outros módulos podem ficar inteiramente dentro deles. */
export const ROOM_KINDS = new Set(['bathroom']);

export function deriveInterior(exterior) {
  const wall = exterior.wall_thickness;
  const originX = exterior.cab_length + wall;
  const cabLeft = (exterior.width - exterior.cab_width) / 2 - wall;
  return {
    length: round(exterior.cell_length - 2 * wall),
    width: round(exterior.width - 2 * wall),
    height: exterior.interior_height,
    originX: round(originX),
    alcoveMinX: round(exterior.alcove_bottom_front - originX),
    alcoveFloor: round(exterior.alcove_bottom + wall - exterior.floor_height),
    alcoveCeiling: round(exterior.height - exterior.roof_thickness - exterior.floor_height),
    cabMinX: round(exterior.dashboard - originX),
    cabFloor: round(exterior.cab_floor - exterior.floor_height),
    cabCeiling: round(exterior.cab_height - CAB_ROOF - exterior.floor_height),
    cabMinY: round(cabLeft + CAB_PANEL),
    cabMaxY: round(cabLeft + exterior.cab_width - CAB_PANEL),
  };
}

/** Aplica a herança de layouts (based_on, remove e substituição por module_id) sem alterar a entrada. */
export function resolveLayouts(layouts) {
  const resolved = new Map();
  const errors = [];
  for (const [index, layout] of layouts.entries()) {
    let modules = [];
    if (layout.based_on) {
      const base = resolved.get(layout.based_on);
      if (!base) {
        errors.push({ path: `/layouts/${index}/based_on`, message: `deve citar um layout anterior: ${layout.based_on}` });
      } else {
        modules = base.modules.slice();
      }
    }
    for (const id of layout.remove ?? []) {
      const position = modules.findIndex((module) => module.module_id === id);
      if (position < 0) errors.push({ path: `/layouts/${index}/remove`, message: `módulo inexistente no layout de base: ${id}` });
      else modules.splice(position, 1);
    }
    for (const module of layout.modules ?? []) {
      const position = modules.findIndex((existing) => existing.module_id === module.module_id);
      if (position >= 0) modules[position] = module;
      else modules.push(module);
    }
    if (modules.length === 0) errors.push({ path: `/layouts/${index}`, message: 'deve ter módulos próprios ou herdados' });
    const { based_on, remove, ...rest } = layout;
    resolved.set(layout.layout_id, { ...rest, modules });
  }
  return { layouts: [...resolved.values()], errors };
}

export function validateLayoutModel(model) {
  const errors = [];
  const addError = (path, message) => errors.push({ path, message });
  const { exterior } = model;
  const interior = deriveInterior(exterior);

  if (Math.abs(exterior.cab_length + exterior.cell_length - exterior.length) > 0.01) {
    addError('/exterior/length', 'deve ser igual a cab_length + cell_length');
  }
  if (exterior.front_axle + exterior.wheelbase + exterior.wheel_radius > exterior.length + EPSILON) {
    addError('/exterior/wheelbase', 'o eixo traseiro e a roda devem caber no comprimento do veículo');
  }
  if (exterior.floor_height + exterior.interior_height + exterior.roof_thickness > exterior.height + EPSILON) {
    addError('/exterior/interior_height', 'piso, altura interna e teto excedem a altura externa');
  }
  if (exterior.cab_width > exterior.width + EPSILON) {
    addError('/exterior/cab_width', 'não pode exceder a largura da célula');
  }
  if (!(exterior.skirt_bottom < exterior.cell_bottom && exterior.cell_bottom < exterior.floor_height)) {
    addError('/exterior/cell_bottom', 'deve ficar entre skirt_bottom e floor_height');
  }
  if (!(exterior.alcove_front < exterior.alcove_bottom_front && exterior.alcove_bottom_front < exterior.cab_length)) {
    addError('/exterior/alcove_bottom_front', 'deve ficar entre alcove_front e cab_length');
  }
  if (exterior.alcove_bottom < exterior.cab_height) {
    addError('/exterior/alcove_bottom', 'a alcova deve ficar acima da cabine');
  }
  if (!(exterior.front_axle < exterior.dashboard && exterior.dashboard < exterior.cab_length)) {
    addError('/exterior/dashboard', 'deve ficar entre o eixo dianteiro e o fim da cabine');
  }
  if (!(exterior.cab_floor < exterior.floor_height && exterior.cab_floor < exterior.cab_height)) {
    addError('/exterior/cab_floor', 'deve ficar abaixo do piso da célula e do teto da cabine');
  }

  checkUnique(model.openings ?? [], 'opening_id', '/openings', addError);
  for (const [index, opening] of (model.openings ?? []).entries()) {
    const span = opening.side === 'rear' ? exterior.width : exterior.length;
    if (opening.along + opening.width > span + EPSILON) {
      addError(`/openings/${index}`, 'ultrapassa a extensão da parede');
    }
    if (opening.bottom + opening.height > exterior.height + EPSILON) {
      addError(`/openings/${index}`, 'ultrapassa a altura do veículo');
    }
  }

  checkUnique(model.fixtures ?? [], 'fixture_id', '/fixtures', addError);
  checkUnique(model.layouts, 'layout_id', '/layouts', addError);
  const { layouts, errors: inheritanceErrors } = resolveLayouts(model.layouts);
  errors.push(...inheritanceErrors);
  for (const [layoutIndex, layout] of layouts.entries()) {
    const basePath = `/layouts/${layoutIndex}`;
    checkUnique(layout.modules, 'module_id', `${basePath}/modules`, addError);
    for (const module of layout.modules) {
      for (const problem of moduleProblems(module, interior)) addError(basePath, `${module.module_id}: ${problem}`);
    }
    for (let i = 0; i < layout.modules.length; i += 1) {
      for (let j = i + 1; j < layout.modules.length; j += 1) {
        const [a, b] = [layout.modules[i], layout.modules[j]];
        if (boxesOverlap(a, b) && !nestedInRoom(a, b)) {
          addError(basePath, `${b.module_id} se sobrepõe a ${a.module_id}`);
        }
      }
    }
  }
  return errors;
}

/** Valida o modelo e devolve os dados usados pela visualização; lança erro se houver inconsistências. */
export function buildLayoutModel(model) {
  const errors = validateLayoutModel(model);
  if (errors.length > 0) {
    throw new Error(`Modelo 3D inválido:\n${errors.map(({ path, message }) => `${path} ${message}`).join('\n')}`);
  }
  return {
    exterior: model.exterior,
    interior: deriveInterior(model.exterior),
    openings: model.openings ?? [],
    fixtures: model.fixtures ?? [],
    decals: model.decals ?? [],
    layouts: resolveLayouts(model.layouts).layouts,
  };
}

function moduleProblems(module, interior) {
  const problems = [];
  const top = module.z + module.height;
  if (module.x + module.length > interior.length + EPSILON) problems.push('ultrapassa o comprimento interno');
  if (module.x >= -EPSILON) {
    if (module.y < -EPSILON || module.y + module.width > interior.width + EPSILON) problems.push('ultrapassa a largura interna');
    if (module.z < -EPSILON) problems.push('fica abaixo do piso');
    if (top > interior.height + EPSILON) problems.push('ultrapassa a altura interna');
  } else if (module.z >= interior.alcoveFloor - EPSILON) {
    if (module.x < interior.alcoveMinX - EPSILON) problems.push('ultrapassa a frente da alcova');
    if (module.y < -EPSILON || module.y + module.width > interior.width + EPSILON) problems.push('ultrapassa a largura interna');
    if (top > interior.alcoveCeiling + EPSILON) problems.push('ultrapassa o teto da alcova');
  } else {
    if (module.x < interior.cabMinX - EPSILON) problems.push('avança sobre o painel da cabine');
    if (module.y < interior.cabMinY - EPSILON || module.y + module.width > interior.cabMaxY + EPSILON) {
      problems.push('ultrapassa a largura da cabine');
    }
    if (module.z < interior.cabFloor - EPSILON) problems.push('fica abaixo do piso da cabine');
    if (top > interior.cabCeiling + EPSILON) problems.push('ultrapassa o teto da cabine');
  }
  if (module.door) {
    const span = ['front', 'rear'].includes(module.door.side) ? module.width : module.length;
    if (module.door.offset + module.door.width > span + EPSILON) problems.push('a porta ultrapassa a face do módulo');
  }
  return problems;
}

function boxesOverlap(a, b) {
  return a.x < b.x + b.length - EPSILON && b.x < a.x + a.length - EPSILON
    && a.y < b.y + b.width - EPSILON && b.y < a.y + a.width - EPSILON
    && a.z < b.z + b.height - EPSILON && b.z < a.z + a.height - EPSILON;
}

function contains(outer, inner) {
  return inner.x >= outer.x - EPSILON && inner.x + inner.length <= outer.x + outer.length + EPSILON
    && inner.y >= outer.y - EPSILON && inner.y + inner.width <= outer.y + outer.width + EPSILON
    && inner.z >= outer.z - EPSILON && inner.z + inner.height <= outer.z + outer.height + EPSILON;
}

function nestedInRoom(a, b) {
  return (ROOM_KINDS.has(a.kind) && !ROOM_KINDS.has(b.kind) && contains(a, b))
    || (ROOM_KINDS.has(b.kind) && !ROOM_KINDS.has(a.kind) && contains(b, a));
}

function checkUnique(items, field, basePath, addError) {
  const seen = new Set();
  for (const [index, item] of items.entries()) {
    if (seen.has(item[field])) addError(`${basePath}/${index}/${field}`, 'deve ser único');
    seen.add(item[field]);
  }
}

function round(value) {
  return Math.round(value * 1000) / 1000;
}
