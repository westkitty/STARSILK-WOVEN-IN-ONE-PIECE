/**
 * Textile state and manufacturing. These are ordinary artistic textiles, never
 * literal Starsilk. The crossing plan, produced crossings and source identities
 * are serializable domain data; a canvas is only one rendering of that data.
 */
import { LIMITS } from './simulation.js';

export const MATERIALS = Object.freeze([
  { id: 'linen', title: 'Spun linen', color: '#d6c7a1', roughness: 0.92, metalness: 0, sheen: 0.18, thickness: 0.76, fibers: 3, fuzz: 0.15, highlight: 0.25 },
  { id: 'wool', title: 'Brushed wool', color: '#d4ad70', roughness: 1, metalness: 0, sheen: 0.08, thickness: 0.98, fibers: 5, fuzz: 0.28, highlight: 0.12 },
  { id: 'silk', title: 'Ordinary silk', color: '#79c9c0', roughness: 0.35, metalness: 0.06, sheen: 0.88, thickness: 0.69, fibers: 1, fuzz: 0, highlight: 0.62 },
  { id: 'copper', title: 'Copper filament', color: '#d8985b', roughness: 0.23, metalness: 0.95, sheen: 0.72, thickness: 0.58, fibers: 1, fuzz: 0, highlight: 0.91 },
  { id: 'glass', title: 'Glass fiber', color: '#b6e5e0', roughness: 0.12, metalness: 0.15, sheen: 1, thickness: 0.45, fibers: 2, fuzz: 0, highlight: 1 },
  { id: 'carbon', title: 'Carbon fiber', color: '#6e8992', roughness: 0.61, metalness: 0.26, sheen: 0.42, thickness: 0.86, fibers: 4, fuzz: 0, highlight: 0.38 },
]);

export const STRUCTURES = Object.freeze([
  { id: 'plain', title: 'Plain weave', description: 'One over, one under; the crossing alternates on each pick.' },
  { id: 'twill', title: 'Diagonal twill', description: 'Two over, two under with a one-thread offset per pick.' },
  { id: 'satin', title: 'Five-shaft satin', description: 'Four-thread floats with a two-position binding advance.' },
  { id: 'basket', title: 'Basket weave', description: 'Two-by-two groups interlace as paired threads.' },
  { id: 'rib', title: 'Warp rib', description: 'Three-thread warp groups create pronounced ribs.' },
  { id: 'herringbone', title: 'Herringbone', description: 'Twill direction reverses every six picks.' },
  { id: 'double', title: 'Double-cloth study', description: 'Alternating bound layers create stepped pockets; an artistic approximation.' },
  { id: 'jacquard', title: 'Jacquard study', description: 'The recorded motif controls the lifted warp within a bound ground.' },
]);

export const MODES = Object.freeze([
  { id: 'topology', title: 'Topological weaving', description: 'Each medallion records a node or a corridor; motif overlaps are not network junctions.' },
  { id: 'traffic', title: 'Traffic weaving', description: 'Only recorded arrivals contribute journey motifs.' },
  { id: 'regional', title: 'Regional weaving', description: 'Group the nodes and relationships of a selected experimental region.' },
  { id: 'comparative', title: 'Comparative weaving', description: 'Record added, removed or changed corridors against another saved configuration.' },
  { id: 'free', title: 'Free artistic weaving', description: 'An independent authored draft with no implied journeys.' },
]);

const MAX_COLUMNS = 128;
const MAX_ROWS = 192;
const MAX_MOTIFS = 2048;
const COLOR = /^#[0-9a-f]{6}$/i;
const SAFE_ID = /^[a-zA-Z0-9_.:/ -]{1,160}$/;
const mod = (value, divisor) => ((value % divisor) + divisor) % divisor;
const own = (value, key) => Object.prototype.hasOwnProperty.call(value, key);
const clone = value => JSON.parse(JSON.stringify(value));
const ids = rows => new Set(rows.map(row => row.id));

function hash(value) {
  const text = typeof value === 'string' ? value : JSON.stringify(value);
  let result = 2166136261;
  for (let i = 0; i < text.length; i++) result = Math.imul(result ^ text.charCodeAt(i), 16777619);
  return result >>> 0;
}

function bounded(value, min, max, name, integer = false) {
  if (!Number.isFinite(value) || value < min || value > max || (integer && !Number.isInteger(value))) {
    throw new Error(`${name} must be ${integer ? 'an integer ' : ''}between ${min} and ${max}.`);
  }
  return value;
}

function string(value, max, name) {
  if (typeof value !== 'string' || value.length > max || !value.trim() || /[\u0000-\u001f]/.test(value)) throw new Error(`Invalid ${name}.`);
  return value;
}

function identifier(value, name) {
  if (typeof value !== 'string' || !SAFE_ID.test(value)) throw new Error(`Invalid ${name}.`);
  return value;
}

function color(value, name = 'thread color') {
  if (typeof value !== 'string' || !COLOR.test(value)) throw new Error(`Invalid ${name}; use a six-digit hex color.`);
  return value.toLowerCase();
}

function optionFrom(list, value, fallback, name) {
  const chosen = value ?? fallback;
  if (!list.some(item => item.id === chosen)) throw new Error(`Unknown ${name}.`);
  return chosen;
}

function normalizeConfig(options = {}) {
  return {
    structure: optionFrom(STRUCTURES, options.structure, 'twill', 'weaving structure'),
    material: optionFrom(MATERIALS, options.material, 'silk', 'thread material'),
    mode: optionFrom(MODES, options.mode, 'topology', 'weaving mode'),
    warpColor: color(options.warpColor ?? '#233e49', 'warp color'),
    weftColor: color(options.weftColor ?? '#51a99c', 'weft color'),
    accentColor: color(options.accentColor ?? '#e0bb74', 'accent color'),
    tension: bounded(options.tension ?? 0.7, 0.1, 1, 'Tension'),
    spacing: bounded(options.spacing ?? 0.14, 0.02, 0.65, 'Spacing'),
    columns: bounded(options.columns ?? 64, 8, MAX_COLUMNS, 'Columns', true),
    rows: bounded(options.rows ?? 96, 8, MAX_ROWS, 'Rows', true),
    speed: bounded(options.speed ?? 320, 1, 10000, 'Crossings per simulation second'),
    region: string(String(options.region ?? 'all'), 80, 'region'),
    seed: bounded(options.seed ?? 73, 0, 0xffffffff, 'Pattern seed', true),
  };
}

function snapshotWorld(world) {
  if (!world || typeof world !== 'object' || !Array.isArray(world.nodes) || !Array.isArray(world.edges)) throw new Error('A textile requires a valid network snapshot.');
  if (world.nodes.length > 512 || world.edges.length > 4096 || (world.vessels?.length ?? 0) > 3000 || (world.arrivals?.length ?? 0) > 10000) throw new Error('Network snapshot exceeds the textile safety limit.');
  const serialized = JSON.stringify(world);
  if (serialized.length > 16000000) throw new Error('Network snapshot is too large.');
  const copy = JSON.parse(serialized);
  if (!copy.arrivals) copy.arrivals = [];
  if (!copy.vessels) copy.vessels = [];
  if (!Array.isArray(copy.arrivals) || !Array.isArray(copy.vessels)) throw new Error('Invalid network records.');
  const nodeIds = new Set();
  for (const node of copy.nodes) {
    identifier(node.id, 'node identity');
    if (nodeIds.has(node.id)) throw new Error('Duplicate source node identity.');
    nodeIds.add(node.id);
  }
  const edgeIds = new Set();
  for (const edge of copy.edges) {
    identifier(edge.id, 'corridor identity');
    if (edgeIds.has(edge.id) || !nodeIds.has(edge.a) || !nodeIds.has(edge.b) || edge.a === edge.b) throw new Error('Invalid source corridor.');
    edgeIds.add(edge.id);
  }
  const arrivalIds = new Set();
  for (const arrival of copy.arrivals) {
    identifier(arrival.id, 'journey identity');
    identifier(arrival.vesselId, 'vessel identity');
    if (arrivalIds.has(arrival.id) || !nodeIds.has(arrival.origin) || !nodeIds.has(arrival.destination) || !Array.isArray(arrival.route) || arrival.route.some(id => !nodeIds.has(id))) throw new Error('Invalid recorded arrival.');
    arrivalIds.add(arrival.id);
  }
  return copy;
}

function edgeKey(edge) { return [edge.a, edge.b].sort().join('::'); }
function available(edge) { return edge.status === 'operational'; }

function buildMotifs(world, config, comparison, selectedJourneyIds) {
  const sortedNodes = [...world.nodes].sort((a, b) => a.id.localeCompare(b.id));
  const sortedEdges = [...world.edges].sort((a, b) => a.id.localeCompare(b.id));
  const degree = new Map(sortedNodes.map(node => [node.id, 0]));
  for (const edge of sortedEdges.filter(available)) {
    degree.set(edge.a, (degree.get(edge.a) ?? 0) + 1);
    degree.set(edge.b, (degree.get(edge.b) ?? 0) + 1);
  }
  const nodeMotif = node => ({
    id: `node:${node.id}`, kind: 'node', nodeId: node.id,
    region: String(node.region ?? 'unassigned'), strength: degree.get(node.id) ?? 0,
    available: node.status === 'operational', label: String(node.name ?? node.id),
  });
  const edgeMotif = edge => ({
    id: `edge:${edge.id}`, kind: 'edge', edgeId: edge.id, nodeId: edge.a,
    route: [edge.a, edge.b], strength: Math.max(1, Number(edge.capacity) || 1),
    available: available(edge), label: `${edge.a} ↔ ${edge.b}`,
    region: String(sortedNodes.find(node => node.id === edge.a)?.region ?? 'unassigned'),
  });
  if (config.mode === 'free') return [];
  if (config.mode === 'traffic') {
    const selected = selectedJourneyIds ? new Set(selectedJourneyIds) : null;
    return world.arrivals.filter(arrival => !selected || selected.has(arrival.id) || selected.has(arrival.vesselId))
      .slice(-MAX_MOTIFS).map(arrival => ({
        id: `journey:${arrival.id}`, kind: 'journey', journeyId: arrival.id,
        vesselId: arrival.vesselId, nodeId: arrival.destination,
        route: [...arrival.route], strength: Math.max(1, arrival.route.length - 1),
        available: true, label: `${arrival.origin} → ${arrival.destination}`,
        category: String(arrival.category ?? 'passenger'), time: Number(arrival.time) || 0,
      }));
  }
  if (config.mode === 'comparative') {
    if (!comparison) return [];
    const before = new Map(comparison.edges.map(edge => [edgeKey(edge), edge]));
    const after = new Map(world.edges.map(edge => [edgeKey(edge), edge]));
    const result = [];
    for (const [key, edge] of after) {
      const old = before.get(key);
      const difference = !old ? 'added' : old.status !== edge.status || old.capacity !== edge.capacity ? 'changed' : null;
      if (difference) result.push({ ...edgeMotif(edge), id: `difference:${edge.id}`, kind: 'difference', difference });
    }
    for (const [key, edge] of before) {
      if (!after.has(key)) result.push({ ...edgeMotif(edge), id: `difference:removed:${edge.id}`, kind: 'difference', difference: 'removed', available: false });
    }
    return result.sort((a, b) => a.id.localeCompare(b.id));
  }
  if (config.mode === 'regional') {
    const nodes = sortedNodes.filter(node => config.region === 'all' || String(node.region) === config.region);
    const selected = ids(nodes);
    return [
      ...nodes.map(nodeMotif),
      ...sortedEdges.filter(edge => selected.has(edge.a) || selected.has(edge.b)).map(edgeMotif),
    ].sort((a, b) => String(a.region).localeCompare(String(b.region)) || a.id.localeCompare(b.id));
  }
  return [...sortedNodes.map(nodeMotif), ...sortedEdges.map(edgeMotif)];
}

/** Returns which warp threads must be lifted, independent of rendering. */
export function warpOverAt(structure, column, row, motif = false, seed = 73) {
  switch (structure) {
    case 'plain': return mod(column + row, 2) === 0;
    case 'twill': return mod(column - row, 4) < 2;
    case 'satin': return mod(column + row * 2, 5) !== 0;
    case 'basket': return mod(Math.floor(column / 2) + Math.floor(row / 2), 2) === 0;
    case 'rib': return mod(Math.floor(column / 3) + row, 2) === 0;
    case 'herringbone': return mod(column - (Math.floor(row / 6) % 2 ? 5 - row % 6 : row % 6), 4) < 2;
    case 'double': return mod(Math.floor(column / 4) + Math.floor(row / 4), 2) === 0 ? mod(column + row, 4) !== 0 : mod(column + row, 4) === 0;
    case 'jacquard': return motif ? mod(column + row + seed, 5) !== 0 : mod(column + row, 2) === 0;
    default: throw new Error('Unknown weaving structure.');
  }
}

function patternCell(column, row, config, motifs) {
  const { columns, rows } = config;
  const border = Math.min(column, columns - 1 - column, row, rows - 1 - row);
  const innerWidth = columns - 6, innerHeight = rows - 6;
  const tileColumns = Math.max(1, Math.min(innerWidth, Math.max(Math.ceil(Math.max(1, motifs.length) / innerHeight), Math.ceil(Math.sqrt(Math.max(1, motifs.length) * innerWidth / innerHeight)))));
  const tileRows = Math.max(1, Math.ceil(Math.max(1, motifs.length) / tileColumns));
  const x = column - 3, y = row - 3;
  const tx = Math.min(tileColumns - 1, Math.floor(Math.max(0, x) / innerWidth * tileColumns));
  const ty = Math.min(tileRows - 1, Math.floor(Math.max(0, y) / innerHeight * tileRows));
  const motifIndex = border >= 3 && motifs.length ? Math.min(motifs.length - 1, ty * tileColumns + tx) : -1;
  const motif = motifs[motifIndex];
  const u = mod(x / innerWidth * tileColumns, 1) * 2 - 1;
  const v = mod(y / innerHeight * tileRows, 1) * 2 - 1;
  const identity = hash(motif?.id ?? String(config.seed));
  const degree = Math.min(8, motif?.strength ?? 3);
  const diamond = Math.abs(u) + Math.abs(v);
  const rim = Math.abs(diamond - 0.73) < 0.15;
  const spine = Math.abs(u) < 0.12 && Math.abs(v) < 0.64;
  const branches = Math.abs(Math.abs(v) - (0.2 + degree * 0.035)) < 0.12 && Math.abs(u) < 0.55;
  const center = (identity % 2 ? Math.abs(u) < 0.22 && Math.abs(v) < 0.22 : diamond < 0.28);
  let accent = border === 1 || (border === 3 && mod(column + row, 3) !== 0);
  if (border > 3) accent = rim || spine || branches || center;
  if (motif && !motif.available && border > 3) accent = rim && mod(column + row, 4) < 2;
  if (!motif && config.mode !== 'free' && border > 3) accent = false;
  if (config.mode === 'free' && border > 3) {
    const sx = mod(column, 16) - 7.5, sy = mod(row, 16) - 7.5;
    accent = Math.abs(Math.abs(sx) + Math.abs(sy) - 6) < 1.6 || mod(column + row + config.seed, 13) < 2;
  }
  const cell = {
    warpOver: warpOverAt(config.structure, column, row, accent, config.seed),
    color: accent ? config.accentColor : config.weftColor,
    woven: false,
    accent,
    motifIndex,
  };
  if (motif) for (const key of ['nodeId', 'edgeId', 'journeyId', 'vesselId']) if (motif[key]) cell[key] = motif[key];
  return cell;
}

export function createTextile(world, options = {}, comparisonWorld = null) {
  const config = normalizeConfig(options);
  const worldSnapshot = snapshotWorld(world);
  const comparisonSnapshot = comparisonWorld ? snapshotWorld(comparisonWorld) : null;
  const maxRecords = Math.min(MAX_MOTIFS, (config.columns - 6) * (config.rows - 6));
  const allMotifs = buildMotifs(worldSnapshot, config, comparisonSnapshot, options.journeyIds);
  const motifs = allMotifs.slice(-maxRecords);
  const cells = [];
  for (let row = 0; row < config.rows; row++) for (let column = 0; column < config.columns; column++) cells.push(patternCell(column, row, config, motifs));
  const identity = hash({ seed: world.seed, tick: world.tick, revision: world.revision, config, motifs });
  return {
    id: `textile-${identity.toString(16)}`,
    schemaVersion: 1,
    title: string(options.title ?? 'Woven in One Piece', 100, 'artwork title'),
    createdTick: Number.isFinite(world.tick) ? world.tick : 0,
    source: {
      worldSnapshot,
      ...(comparisonSnapshot ? { comparisonSnapshot } : {}),
      motifs,
      eligibleMotifs: allMotifs.length,
      capturedMotifs: motifs.length,
      omittedMotifs: Math.max(0, allMotifs.length - motifs.length),
      authority: 'experimental',
      description: MODES.find(mode => mode.id === config.mode).description,
    },
    config,
    cells,
    manufactured: 0,
    total: cells.length,
    paused: false,
    fraction: 0,
    revision: 0,
  };
}

export function regenerateTextile(world, art, options = {}, comparisonWorld = null) {
  return createTextile(world, { ...art.config, title: art.title, ...options }, comparisonWorld ?? art.source.comparisonSnapshot ?? null);
}

/**
 * Explicit opt-in live capture. Each newly recorded arrival receives one band
 * of unused, unmanufactured ground crossings. Existing motif cells and every
 * produced crossing remain untouched. When ground is occupied the draft grows
 * by rows, at most to MAX_ROWS. This does not manufacture a crossing itself.
 *
 * Rendering contract: art.id stays stable; observe art.revision and config.rows
 * to invalidate draft/geometry caches. source.liveFull reports the hard bound;
 * omittedMotifs counts currently offered real arrivals that could not fit.
 */
export function appendTrafficJourneys(art, world) {
  if (art?.config?.mode !== 'traffic') return { captured: 0, full: false };
  if (art.schemaVersion !== 1 || art.cells.length !== art.config.rows * art.config.columns) throw new Error('Invalid live textile state.');
  const current = snapshotWorld(world);
  const capturedIds = new Set(art.source.motifs.map(motif => motif.journeyId).filter(Boolean));
  const previousArrivals = new Map(art.source.worldSnapshot.arrivals.map(arrival => [arrival.id, arrival]));
  const currentArrivals = new Map(current.arrivals.map(arrival => [arrival.id, arrival]));
  for (const id of capturedIds) {
    const old = previousArrivals.get(id), next = currentArrivals.get(id);
    if (!old) throw new Error('A captured live journey has lost its source record.');
    if (next && (old.vesselId !== next.vesselId || old.origin !== next.origin || old.destination !== next.destination || JSON.stringify(old.route) !== JSON.stringify(next.route))) {
      throw new Error('This network reuses a captured journey identity for a different journey.');
    }
  }
  const candidates = current.arrivals.filter(arrival => !capturedIds.has(arrival.id));
  const fullBands = [], partialBands = [];
  for (let row = Math.floor(art.manufactured / art.config.columns); row < art.config.rows; row++) {
    const indices = [];
    for (let column = 0; column < art.config.columns; column++) {
      const index = row * art.config.columns + column, cell = art.cells[index];
      if (!cell.woven && cell.motifIndex === -1 && !cell.authored) indices.push(index);
    }
    if (indices.length === art.config.columns) fullBands.push({ row, indices });
    else if (indices.length) partialBands.push({ row, indices });
  }
  const bands = [...fullBands, ...partialBands];
  const capacity = Math.min(MAX_MOTIFS - art.source.motifs.length, bands.length + MAX_ROWS - art.config.rows);
  const count = Math.max(0, Math.min(candidates.length, capacity));
  const full = count === capacity;
  if (!candidates.length) return { captured: 0, full: art.source.liveFull ?? capacity === 0 };

  // Every existing and newly accepted motif keeps its exact actual record,
  // including arrivals evicted from the live model. Fill only the remaining
  // world-history capacity with recent non-motif arrivals so this snapshot is
  // still restorable by the simulation, whose bound is stricter than the
  // general textile provenance parser. MAX_MOTIFS stays below LIMITS.arrivals.
  const pinned = [...capturedIds].map(id => previousArrivals.get(id)).concat(candidates.slice(0, count));
  const pinnedIds = new Set(pinned.map(arrival => arrival.id));
  const remaining = Math.max(0, LIMITS.arrivals - pinned.length);
  const recent = current.arrivals.filter(arrival => !pinnedIds.has(arrival.id));
  current.arrivals = [...pinned, ...(remaining ? recent.slice(-remaining) : [])]
    .sort((a, b) => (a.time ?? 0) - (b.time ?? 0));
  // Keep needed former nodes as historical source records as well.
  const neededNodeIds = new Set(current.arrivals.flatMap(arrival => [arrival.origin, arrival.destination, ...arrival.route]));
  const nodeIds = new Set(current.nodes.map(node => node.id));
  for (const node of art.source.worldSnapshot.nodes) {
    if (neededNodeIds.has(node.id) && !nodeIds.has(node.id)) { current.nodes.push(clone(node)); nodeIds.add(node.id); }
  }
  // Check the assembled provenance before any mutation of the draft.
  const nextSnapshot = snapshotWorld(current);
  const finalRows = art.config.rows + Math.max(0, count - bands.length);
  const nextCells = [];
  const nextMotifs = [];
  for (let index = 0; index < count; index++) {
    const arrival = candidates[index];
    const motifIndex = art.source.motifs.length + index;
    const motif = {
      id: `journey:${arrival.id}`, kind: 'journey', journeyId: arrival.id,
      vesselId: arrival.vesselId, nodeId: arrival.destination,
      route: [...arrival.route], strength: Math.max(1, arrival.route.length - 1),
      available: true, label: `${arrival.origin} → ${arrival.destination}`,
      category: String(arrival.category ?? 'passenger'), time: Number(arrival.time) || 0,
    };
    const band = bands[index] ?? {
      row: art.config.rows + index - bands.length,
      indices: Array.from({ length: art.config.columns }, (_, column) => (art.config.rows + index - bands.length) * art.config.columns + column),
    };
    band.indices.forEach((cellIndex, offset) => {
      const column = cellIndex % art.config.columns;
      const normalized = band.indices.length === 1 ? 0 : offset / (band.indices.length - 1) * 2 - 1;
      const rhythm = Math.max(2, Math.min(8, motif.strength + 2));
      const accent = Math.abs(normalized) < 0.2 || Math.abs(Math.abs(normalized) - 0.65) < 0.13 || mod(column + band.row, rhythm) === 0;
      nextCells.push([cellIndex, {
        warpOver: warpOverAt(art.config.structure, column, band.row, accent, art.config.seed),
        color: accent ? art.config.accentColor : art.config.weftColor,
        woven: false, accent, motifIndex,
        nodeId: motif.nodeId, journeyId: motif.journeyId, vesselId: motif.vesselId,
      }]);
    });
    nextMotifs.push(motif);
  }
  for (const [index, cell] of nextCells) art.cells[index] = cell;
  art.config.rows = finalRows;
  art.total = art.cells.length;
  art.source.motifs.push(...nextMotifs);
  art.source.worldSnapshot = nextSnapshot;
  art.source.capturedMotifs = art.source.motifs.length;
  art.source.omittedMotifs = candidates.length - count;
  art.source.eligibleMotifs = art.source.capturedMotifs + art.source.omittedMotifs;
  art.source.liveFull = full;
  art.source.lastLiveTick = Number.isSafeInteger(world.tick) ? world.tick : 0;
  art.revision++;
  return { captured: count, full };
}

function coordinateAtOrder(art, order) {
  const { columns } = art.config;
  const row = Math.floor(order / columns);
  const offset = order % columns;
  return { row, column: row % 2 ? columns - 1 - offset : offset };
}

function orderAt(art, column, row) {
  return row * art.config.columns + (row % 2 ? art.config.columns - 1 - column : column);
}

export function crossingIsManufactured(art, column, row) {
  return Boolean(art.cells[row * art.config.columns + column]?.woven);
}

export function manufacturingState(art) {
  const complete = art.manufactured === art.total;
  const order = Math.min(art.total - 1, art.manufactured);
  const { column, row } = coordinateAtOrder(art, order);
  return {
    row, column, direction: row % 2 ? -1 : 1,
    shuttle: complete ? (row % 2 ? 0 : 1) : column / Math.max(1, art.config.columns - 1),
    completedRows: Math.floor(art.manufactured / art.config.columns),
    pickProgress: (art.manufactured % art.config.columns) / art.config.columns,
    progress: art.manufactured / art.total,
    complete,
    shed: art.cells.slice(row * art.config.columns, (row + 1) * art.config.columns).map(cell => cell.warpOver),
  };
}

/** Produce real crossings, preserving partial-pick progress across save/load. */
export function manufacture(art, dt) {
  bounded(dt, 0, 3600, 'Manufacturing time step');
  if (art.paused || art.manufactured >= art.total || dt === 0) return manufacturingState(art);
  const accumulated = art.fraction + dt * art.config.speed / (0.7 + art.config.tension * 0.45);
  const count = Math.min(art.total - art.manufactured, Math.floor(accumulated + 1e-9));
  art.fraction = accumulated - Math.floor(accumulated + 1e-9);
  if (art.fraction < 0) art.fraction = 0;
  for (let i = 0; i < count; i++) {
    const { column, row } = coordinateAtOrder(art, art.manufactured);
    art.cells[row * art.config.columns + column].woven = true;
    art.manufactured++;
  }
  if (art.manufactured === art.total) art.fraction = 0;
  if (count) art.revision++;
  return manufacturingState(art);
}

export function setCell(art, column, row, warpOver, threadColor) {
  bounded(column, 0, art.config.columns - 1, 'Column', true);
  bounded(row, 0, art.config.rows - 1, 'Row', true);
  if (warpOver !== undefined && typeof warpOver !== 'boolean') throw new Error('A crossing lift must be true or false.');
  if (threadColor !== undefined) color(threadColor);
  const cell = art.cells[row * art.config.columns + column];
  cell.warpOver = warpOver ?? !cell.warpOver;
  if (threadColor !== undefined) cell.color = threadColor.toLowerCase();
  cell.authored = true;
  art.revision++;
  return cell;
}

export function motifAt(art, column, row) {
  if (!Number.isInteger(column) || !Number.isInteger(row) || column < 0 || column >= art.config.columns || row < 0 || row >= art.config.rows) return null;
  const cell = art.cells[row * art.config.columns + column];
  const motif = art.source.motifs[cell.motifIndex];
  return {
    column, col: column, row, warpOver: cell.warpOver, woven: cell.woven,
    color: cell.color, authored: Boolean(cell.authored),
    ...(motif ? clone(motif) : { kind: 'ground', label: 'Woven ground' }),
  };
}

/** Accepts either an arrival/journey ID or its persistent vessel ID. */
export function motifsForJourney(art, journeyId) {
  const result = [];
  for (let index = 0; index < art.cells.length; index++) {
    const cell = art.cells[index];
    if (cell.journeyId === journeyId || cell.vesselId === journeyId) {
      result.push({ col: index % art.config.columns, column: index % art.config.columns, row: Math.floor(index / art.config.columns), journeyId: cell.journeyId, vesselId: cell.vesselId, woven: cell.woven });
    }
  }
  return result;
}

/** Validate without mutating the current artwork or trusting serialized flags. */
export function validateTextile(value) {
  if (!value || typeof value !== 'object' || value.schemaVersion !== 1) throw new Error('Unsupported textile schema.');
  const serialized = JSON.stringify(value);
  if (serialized.length > 24000000) throw new Error('Textile exceeds the import size limit.');
  const art = JSON.parse(serialized);
  identifier(art.id, 'artwork identity');
  string(art.title, 100, 'artwork title');
  art.config = normalizeConfig(art.config);
  const total = art.config.columns * art.config.rows;
  if (art.total !== total || !Array.isArray(art.cells) || art.cells.length !== total) throw new Error('Textile grid dimensions do not match.');
  bounded(art.manufactured, 0, total, 'Manufactured crossings', true);
  bounded(art.fraction ?? 0, 0, 0.9999999999999999, 'Partial crossing progress');
  bounded(art.createdTick, 0, Number.MAX_SAFE_INTEGER, 'Creation tick', true);
  if (typeof art.paused !== 'boolean' || !art.source || !Array.isArray(art.source.motifs) || art.source.motifs.length > MAX_MOTIFS) throw new Error('Invalid textile provenance.');
  if (art.source.liveFull !== undefined && typeof art.source.liveFull !== 'boolean') throw new Error('Invalid live textile capacity state.');
  if (art.source.lastLiveTick !== undefined) bounded(art.source.lastLiveTick, 0, Number.MAX_SAFE_INTEGER, 'Live capture tick', true);
  art.source.worldSnapshot = snapshotWorld(art.source.worldSnapshot);
  if (art.source.comparisonSnapshot) art.source.comparisonSnapshot = snapshotWorld(art.source.comparisonSnapshot);
  const worlds = [art.source.worldSnapshot, ...(art.source.comparisonSnapshot ? [art.source.comparisonSnapshot] : [])];
  const nodeIds = new Set(worlds.flatMap(world => world.nodes.map(node => node.id)));
  const edgeIds = new Set(worlds.flatMap(world => world.edges.map(edge => edge.id)));
  const arrivals = new Map(art.source.worldSnapshot.arrivals.map(arrival => [arrival.id, arrival]));
  for (const motif of art.source.motifs) {
    identifier(motif.id, 'motif identity');
    if (!['node', 'edge', 'journey', 'difference'].includes(motif.kind)) throw new Error('Invalid motif type.');
    if (motif.nodeId && !nodeIds.has(motif.nodeId)) throw new Error('Motif references a missing node.');
    if (motif.edgeId && !edgeIds.has(motif.edgeId)) throw new Error('Motif references a missing corridor.');
    if (motif.journeyId) {
      const arrival = arrivals.get(motif.journeyId);
      if (!arrival || arrival.vesselId !== motif.vesselId || JSON.stringify(arrival.route) !== JSON.stringify(motif.route)) throw new Error('Motif references an unrecorded journey.');
    }
    if (motif.kind === 'journey' && !motif.journeyId) throw new Error('Journey motif has no recorded journey.');
  }
  for (let index = 0; index < art.cells.length; index++) {
    const cell = art.cells[index];
    if (!cell || typeof cell.warpOver !== 'boolean' || typeof cell.woven !== 'boolean') throw new Error('Invalid warp/weft crossing.');
    color(cell.color);
    bounded(cell.motifIndex, -1, art.source.motifs.length - 1, 'Motif index', true);
    const row = Math.floor(index / art.config.columns), column = index % art.config.columns;
    if (cell.woven !== (orderAt(art, column, row) < art.manufactured)) throw new Error('Manufactured crossings are inconsistent with the shuttle history.');
    const motif = art.source.motifs[cell.motifIndex];
    for (const key of ['nodeId', 'edgeId', 'journeyId', 'vesselId']) {
      if (own(cell, key) && cell[key] !== motif?.[key]) throw new Error('Crossing provenance does not match its motif.');
    }
  }
  art.source.authority = 'experimental';
  art.fraction ??= 0;
  art.revision = Number.isInteger(art.revision) && art.revision >= 0 ? art.revision : 0;
  return art;
}

function shade(hex, amount) {
  const rgb = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  return `rgb(${rgb.map(value => Math.round(amount >= 0 ? value + (255 - value) * amount : value * (1 + amount))).join(',')})`;
}

/**
 * Render individual produced crossings. Bare warp remains visible ahead of the
 * shuttle. `complete:true` is an explicit draft preview, not manufactured work.
 * The caller owns texture disposal and canvas resolution.
 */
export function drawTextile(canvas, art, { complete = false, highlightJourney = null } = {}) {
  const context = canvas.getContext('2d');
  if (!context) throw new Error('A two-dimensional canvas is required for textile rendering.');
  const width = canvas.width, height = canvas.height;
  const { columns, rows, tension, spacing, warpColor } = art.config;
  const material = MATERIALS.find(item => item.id === art.config.material);
  const cellWidth = width / columns, cellHeight = height / rows;
  const threadWidth = cellWidth * (1 - spacing) * material.thickness;
  const threadHeight = cellHeight * (1 - spacing) * material.thickness;
  const gradients = new Map();
  context.clearRect(0, 0, width, height);
  context.fillStyle = '#03080b';
  context.fillRect(0, 0, width, height);

  function thread(x, y, w, h, hex, vertical, over, index) {
    const key = `${hex}:${vertical}:${over}`;
    let stops = gradients.get(key);
    if (!stops) {
      stops = [shade(hex, -0.64), shade(hex, -0.12), shade(hex, material.highlight * (over ? 0.7 : 0.22)), shade(hex, -0.45)];
      gradients.set(key, stops);
    }
    const gradient = context.createLinearGradient(x, y, x + (vertical ? w : 0), y + (vertical ? 0 : h));
    gradient.addColorStop(0, stops[0]);
    gradient.addColorStop(0.3, stops[1]);
    gradient.addColorStop(material.metalness > 0.8 ? 0.43 : 0.54, stops[2]);
    gradient.addColorStop(1, stops[3]);
    context.fillStyle = gradient;
    context.fillRect(x, y, w, h);
    if (material.fibers > 1 && Math.min(w, h) > 2) {
      context.strokeStyle = shade(hex, over ? 0.15 : -0.15);
      context.lineWidth = Math.max(0.4, Math.min(w, h) * 0.035);
      for (let f = 1; f < material.fibers; f++) {
        const a = (f + ((index * 13 + f * 7) % 11) * 0.015) / material.fibers;
        context.beginPath();
        if (vertical) { context.moveTo(x + w * a, y); context.lineTo(x + w * (a + 0.07 * (1 - tension)), y + h); }
        else { context.moveTo(x, y + h * a); context.lineTo(x + w, y + h * (a + 0.08 * (1 - tension))); }
        context.stroke();
      }
    }
    if (material.fuzz && index % 3 === 0 && Math.min(w, h) > 3) {
      context.strokeStyle = shade(hex, 0.1);
      context.lineWidth = 0.45;
      const protrusion = Math.min(w, h) * material.fuzz;
      context.beginPath();
      context.moveTo(x - protrusion, y + h * 0.3);
      context.lineTo(x + w * 0.4, y + h * 0.62);
      context.stroke();
    }
  }

  // Warp is physically present before the first weft pick.
  for (let column = 0; column < columns; column++) {
    const x = column * cellWidth + (cellWidth - threadWidth) / 2;
    thread(x, 0, threadWidth, height, warpColor, true, false, column);
  }
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const index = row * columns + column;
      const cell = art.cells[index];
      if (!complete && !cell.woven) continue;
      const x = column * cellWidth, y = row * cellHeight;
      const wx = x + (cellWidth - threadWidth) / 2;
      const wy = y + (cellHeight - threadHeight) / 2;
      // Each crossing has both strands. The lift plan chooses their actual order.
      if (cell.warpOver) {
        thread(x, wy, cellWidth, threadHeight, cell.color, false, false, index);
        context.fillStyle = '#00000080';
        context.fillRect(wx - cellWidth * 0.08, wy, threadWidth + cellWidth * 0.16, threadHeight);
        thread(wx, y, threadWidth, cellHeight, warpColor, true, true, index);
      } else {
        context.fillStyle = '#00000080';
        context.fillRect(wx, wy - cellHeight * 0.08, threadWidth, threadHeight + cellHeight * 0.16);
        thread(x, wy, cellWidth, threadHeight, cell.color, false, true, index);
      }
      if (highlightJourney && (cell.journeyId === highlightJourney || cell.vesselId === highlightJourney)) {
        context.fillStyle = '#e7dfa442';
        context.fillRect(x, y, cellWidth, cellHeight);
      }
    }
  }
  return canvas;
}
