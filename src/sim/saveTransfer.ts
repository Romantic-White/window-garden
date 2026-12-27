import type { CareEventKind, GardenSaveState, PlantPlacement, TimeMode, WeatherMode } from '../types';
import {
  createInitialState,
  normalizeGardenState,
  saveGardenState,
  serializeGardenState,
} from './storage';

export const SAVE_APP_ID = 'window-garden';
export const SAVE_SCHEMA_VERSION = 1;
export const SAVE_CODE_PREFIX_V1 = 'WGARD1:';
export const SAVE_CODE_PREFIX_V2 = 'WGARD2:';
export const SAVE_CODE_PREFIX = SAVE_CODE_PREFIX_V2;

export interface SaveSummary {
  dew: number;
  placedCount: number;
  ownedPlantsCount: number;
  ownedPotsCount: number;
  unlockedSlotsCount: number;
}

export interface GardenSaveEnvelope {
  app: typeof SAVE_APP_ID;
  schemaVersion: typeof SAVE_SCHEMA_VERSION;
  exportedAt: string;
  checksum: string;
  summary: SaveSummary;
  data: GardenSaveState;
}

export type SaveImportResult =
  | {
      ok: true;
      envelope: GardenSaveEnvelope;
      normalizedData: GardenSaveState;
      summary: SaveSummary;
      exportedAt: string;
    }
  | {
      ok: false;
      error: string;
    };

/**
 * Compact tuple for a single PlantPlacement (slotId is the map key):
 * [plantId, potId, growthProgress, moisture, dewStored, dewFraction, careCode(0=null,1=dust,2=ladybug), careTimer, plantedAt]
 */
type SlimPlacementTupleV2 = [
  string,
  string,
  number,
  number,
  number,
  number,
  0 | 1 | 2,
  number,
  number,
];

interface SlimGardenV2 {
  a: typeof SAVE_APP_ID;
  t: number;
  dw: number;
  td: number;
  op?: string[];
  pt?: string[];
  sl?: string[];
  pl: Record<string, SlimPlacementTupleV2>;
  tm?: TimeMode;
  w?: WeatherMode;
  sn?: 1;
  cp?: number;
  cg?: string[];
}

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder('utf-8', { fatal: true });

/** Deterministic JSON stringification with recursively sorted object keys */
export function canonicalStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalStringify(item)).join(',')}]`;
  }
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj).sort();
  const entries: string[] = [];
  for (const key of keys) {
    const val = obj[key];
    if (val === undefined) continue;
    entries.push(`${JSON.stringify(key)}:${canonicalStringify(val)}`);
  }
  return `{${entries.join(',')}}`;
}

/** Deterministic FNV-1a 32-bit hex checksum (8 lowercase hex chars) over UTF-8 bytes */
export function fnv1a32Hex(text: string): string {
  const bytes = textEncoder.encode(text);
  let hash = 0x811c9dc5;
  for (let i = 0; i < bytes.length; i++) {
    hash ^= bytes[i];
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

function bytesToBase64Url(bytes: Uint8Array): string {
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const sub = bytes.subarray(i, Math.min(i + chunkSize, bytes.length));
    binary += String.fromCharCode(...sub);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(b64url: string): Uint8Array | null {
  const cleaned = b64url.replace(/\s+/g, '');
  if (!cleaned || !/^[A-Za-z0-9\-_]+$/.test(cleaned)) return null;
  const normalized = cleaned.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (normalized.length % 4)) % 4;
  const padded = normalized + '='.repeat(padLen);
  try {
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

export function isDeflateRawSupported(): boolean {
  return typeof CompressionStream === 'function' && typeof DecompressionStream === 'function';
}

async function transformDeflateRaw(
  bytes: Uint8Array,
  mode: 'compress' | 'decompress',
): Promise<Uint8Array> {
  const input = new Uint8Array(bytes.byteLength);
  input.set(bytes);
  const stream =
    mode === 'compress'
      ? new CompressionStream('deflate-raw')
      : new DecompressionStream('deflate-raw');
  const transformed = new Blob([input])
    .stream()
    .pipeThrough(stream as unknown as ReadableWritablePair<Uint8Array, Uint8Array>);
  const buf = await new Response(transformed).arrayBuffer();
  return new Uint8Array(buf);
}

function encodeCareEvent(care: CareEventKind | null): 0 | 1 | 2 {
  if (care === 'dust') return 1;
  if (care === 'ladybug') return 2;
  return 0;
}

function decodeCareEvent(code: unknown): CareEventKind | null {
  if (code === 1) return 'dust';
  if (code === 2) return 'ladybug';
  return null;
}

function slimGardenData(state: GardenSaveState, now: number): SlimGardenV2 {
  const data = serializeGardenState(state, now);
  const defaults = createInitialState();
  const defaultPlants = new Set(defaults.ownedPlantIds);
  const defaultPots = new Set(defaults.ownedPotIds);
  const defaultSlots = new Set(defaults.unlockedSlotIds);

  const extraPlants = data.ownedPlantIds.filter((id) => !defaultPlants.has(id));
  const extraPots = data.ownedPotIds.filter((id) => !defaultPots.has(id));
  const extraSlots = data.unlockedSlotIds.filter((id) => !defaultSlots.has(id));

  const pl: Record<string, SlimPlacementTupleV2> = {};
  for (const [sid, p] of Object.entries(data.placements)) {
    pl[sid] = [
      p.plantId,
      p.potId,
      p.growthProgress,
      p.moisture,
      p.dewStored,
      p.dewFraction,
      encodeCareEvent(p.careEvent),
      p.careTimer,
      p.plantedAt,
    ];
  }

  const slim: SlimGardenV2 = {
    a: SAVE_APP_ID,
    t: Math.floor(now),
    dw: data.dew,
    td: data.totalDewEarned,
    pl,
  };
  if (extraPlants.length > 0) slim.op = extraPlants;
  if (extraPots.length > 0) slim.pt = extraPots;
  if (extraSlots.length > 0) slim.sl = extraSlots;
  if (data.timeMode !== 'auto') slim.tm = data.timeMode;
  if (data.weather !== 'sunny') slim.w = data.weather;
  if (data.soundEnabled) slim.sn = 1;
  if (data.catPets !== 0) slim.cp = data.catPets;
  if (data.claimedGoalIds.length > 0) slim.cg = data.claimedGoalIds;

  return slim;
}

function expandGardenV2(raw: Record<string, unknown>): {
  normalizedData: GardenSaveState;
  exportedAt: string;
} | null {
  if (raw.a !== SAVE_APP_ID) return null;
  if (typeof raw.dw !== 'number' || !Number.isFinite(raw.dw)) return null;
  if (typeof raw.td !== 'number' || !Number.isFinite(raw.td)) return null;
  if (!raw.pl || typeof raw.pl !== 'object' || Array.isArray(raw.pl)) return null;

  const placements: Record<string, PlantPlacement> = {};
  for (const [sid, tuple] of Object.entries(raw.pl as Record<string, unknown>)) {
    if (!Array.isArray(tuple) || tuple.length < 9) return null;
    if (typeof tuple[0] !== 'string' || typeof tuple[1] !== 'string') return null;
    placements[sid] = {
      slotId: sid,
      plantId: tuple[0],
      potId: tuple[1],
      growthProgress: Number(tuple[2]),
      moisture: Number(tuple[3]),
      dewStored: Number(tuple[4]),
      dewFraction: Number(tuple[5]),
      careEvent: decodeCareEvent(tuple[6]),
      careTimer: Number(tuple[7]),
      plantedAt: Number(tuple[8]),
    };
  }

  const defaults = createInitialState();
  const normalizedData = normalizeGardenState({
    dew: raw.dw,
    totalDewEarned: raw.td,
    ownedPlantIds: Array.isArray(raw.op)
      ? [...defaults.ownedPlantIds, ...(raw.op as string[])]
      : defaults.ownedPlantIds,
    ownedPotIds: Array.isArray(raw.pt)
      ? [...defaults.ownedPotIds, ...(raw.pt as string[])]
      : defaults.ownedPotIds,
    unlockedSlotIds: Array.isArray(raw.sl)
      ? [...defaults.unlockedSlotIds, ...(raw.sl as string[])]
      : defaults.unlockedSlotIds,
    placements,
    timeMode: (raw.tm as TimeMode | undefined) ?? 'auto',
    weather: (raw.w as WeatherMode | undefined) ?? 'sunny',
    soundEnabled: Boolean(raw.sn),
    catPets: raw.cp === undefined ? 0 : Number(raw.cp),
    claimedGoalIds: Array.isArray(raw.cg) ? (raw.cg as string[]) : [],
    lastSavedAt: Date.now(),
  });

  const tNum = Number(raw.t);
  const exportedAt =
    Number.isFinite(tNum) && tNum > 0 ? new Date(tNum).toISOString() : new Date().toISOString();

  return { normalizedData, exportedAt };
}

export function buildSaveSummary(state: GardenSaveState): SaveSummary {
  return {
    dew: Math.max(0, Math.floor(state.dew)),
    placedCount: Object.keys(state.placements ?? {}).length,
    ownedPlantsCount: Array.isArray(state.ownedPlantIds) ? state.ownedPlantIds.length : 0,
    ownedPotsCount: Array.isArray(state.ownedPotIds) ? state.ownedPotIds.length : 0,
    unlockedSlotsCount: Array.isArray(state.unlockedSlotIds)
      ? state.unlockedSlotIds.length
      : 0,
  };
}

export function buildSaveEnvelope(state: GardenSaveState): GardenSaveEnvelope {
  const now = Date.now();
  const data = serializeGardenState(state, now);
  const checksum = fnv1a32Hex(canonicalStringify(data));
  return {
    app: SAVE_APP_ID,
    schemaVersion: SAVE_SCHEMA_VERSION,
    exportedAt: new Date(now).toISOString(),
    checksum,
    summary: buildSaveSummary(data),
    data,
  };
}

/** Legacy synchronous v1 encoder (also used as fallback if CompressionStream is unavailable) */
export function encodeSaveCodeV1(state: GardenSaveState): string {
  const envelope = buildSaveEnvelope(state);
  const utf8 = textEncoder.encode(JSON.stringify(envelope));
  return `${SAVE_CODE_PREFIX_V1}${bytesToBase64Url(utf8)}`;
}

/**
 * Encodes a compact `WGARD2:<fnv1a8>:<b64url>` save code using structure slimming + deflate-raw.
 * Gracefully falls back to `WGARD1:` if CompressionStream('deflate-raw') is unavailable.
 */
export async function encodeSaveCode(state: GardenSaveState): Promise<string> {
  if (isDeflateRawSupported()) {
    try {
      const now = Date.now();
      const slim = slimGardenData(state, now);
      const slimJson = JSON.stringify(slim);
      const checksum = fnv1a32Hex(slimJson);
      const compressed = await transformDeflateRaw(textEncoder.encode(slimJson), 'compress');
      return `${SAVE_CODE_PREFIX_V2}${checksum}:${bytesToBase64Url(compressed)}`;
    } catch {
      // Fall back to v1 uncompressed save code
    }
  }
  return encodeSaveCodeV1(state);
}

export function exportSaveJsonText(state: GardenSaveState): string {
  const envelope = buildSaveEnvelope(state);
  return JSON.stringify(envelope, null, 2);
}

export function formatExportFilename(date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  const y = date.getFullYear();
  const m = pad(date.getMonth() + 1);
  const d = pad(date.getDate());
  const hh = pad(date.getHours());
  const mm = pad(date.getMinutes());
  return `window-garden-save-${y}${m}${d}-${hh}${mm}.json`;
}

export function downloadSaveFile(state: GardenSaveState): string {
  const json = exportSaveJsonText(state);
  const filename = formatExportFilename();
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  window.setTimeout(() => {
    a.remove();
    URL.revokeObjectURL(url);
  }, 1500);
  return filename;
}

export async function copyTextWithFallback(text: string): Promise<boolean> {
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to execCommand fallback
    }
  }

  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-9999px';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    ta.setSelectionRange(0, text.length);
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}

async function parseV2SaveCode(compact: string): Promise<SaveImportResult> {
  const body = compact.slice(SAVE_CODE_PREFIX_V2.length);
  const sep = body.indexOf(':');
  if (sep <= 0) {
    return { ok: false, error: '存档码格式有误或校验段缺失，请确认复制完整。' };
  }
  const checksumHex = body.slice(0, sep);
  const b64Payload = body.slice(sep + 1);
  if (!/^[0-9a-f]{8}$/i.test(checksumHex) || !b64Payload) {
    return { ok: false, error: '存档码校验格式无效或内容不完整，请确认复制完整。' };
  }
  if (!isDeflateRawSupported()) {
    return {
      ok: false,
      error: '当前浏览器不支持解压新版 WGARD2 存档码，请改用 .json 文件导入或升级浏览器。',
    };
  }
  const compressed = base64UrlToBytes(b64Payload);
  if (!compressed) {
    return {
      ok: false,
      error: '存档码解码失败：内容可能被截断或混入了多余字符，未改动当前窗台。',
    };
  }

  let jsonText: string;
  try {
    const inflated = await transformDeflateRaw(compressed, 'decompress');
    jsonText = textDecoder.decode(inflated);
  } catch {
    return {
      ok: false,
      error: '存档码解压失败：数据可能被篡改或复制不完整，已拒绝导入且未改动当前窗台。',
    };
  }

  const expectedChecksum = fnv1a32Hex(jsonText);
  if (expectedChecksum !== checksumHex.toLowerCase()) {
    return {
      ok: false,
      error: '存档校验未通过：数据可能被篡改或复制不完整，已拒绝导入且未改动当前窗台。',
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    return { ok: false, error: '存档内容解析失败，未改动当前窗台。' };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, error: '存档格式不正确，未改动当前窗台。' };
  }

  const obj = parsed as Record<string, unknown>;
  if (typeof obj.a === 'string' && obj.a !== SAVE_APP_ID) {
    return {
      ok: false,
      error: `这份存档属于其他游戏（${obj.a}），无法导入到《拾光窗台》。`,
    };
  }

  const expanded = expandGardenV2(obj);
  if (!expanded) {
    return { ok: false, error: '存档数据字段不完整或已损坏，未改动当前窗台。' };
  }

  const summary = buildSaveSummary(expanded.normalizedData);
  const envelope: GardenSaveEnvelope = {
    app: SAVE_APP_ID,
    schemaVersion: SAVE_SCHEMA_VERSION,
    exportedAt: expanded.exportedAt,
    checksum: fnv1a32Hex(canonicalStringify(expanded.normalizedData)),
    summary,
    data: expanded.normalizedData,
  };

  return {
    ok: true,
    envelope,
    normalizedData: expanded.normalizedData,
    summary,
    exportedAt: expanded.exportedAt,
  };
}

export async function parseSaveImport(rawInput: string): Promise<SaveImportResult> {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { ok: false, error: '请先粘贴存档码，或选择一个 .json 存档文件。' };
  }

  const compact = trimmed.replace(/\s+/g, '');

  if (compact.startsWith(SAVE_CODE_PREFIX_V2)) {
    return parseV2SaveCode(compact);
  }

  let jsonText: string;
  if (compact.startsWith(SAVE_CODE_PREFIX_V1)) {
    const payload = compact.slice(SAVE_CODE_PREFIX_V1.length);
    if (!payload) {
      return { ok: false, error: '存档码内容为空，请确认复制完整。' };
    }
    const bytes = base64UrlToBytes(payload);
    if (!bytes) {
      return {
        ok: false,
        error: '存档码解码失败：内容可能被截断或混入了多余字符，未改动当前窗台。',
      };
    }
    try {
      jsonText = textDecoder.decode(bytes);
    } catch {
      return {
        ok: false,
        error: '存档码解码失败：内容可能被截断或混入了多余字符，未改动当前窗台。',
      };
    }
  } else if (trimmed.startsWith('{')) {
    jsonText = trimmed;
  } else {
    const prefixMatch = compact.match(/^([A-Z][A-Z0-9_-]{2,15}):/);
    if (prefixMatch && prefixMatch[1] !== 'WGARD1' && prefixMatch[1] !== 'WGARD2') {
      return {
        ok: false,
        error: `这份存档码来自其他游戏（${prefixMatch[1]}），无法导入到《拾光窗台》。`,
      };
    }
    return {
      ok: false,
      error: '无法识别的存档格式：请粘贴以 WGARD2: 或 WGARD1: 开头的存档码，或导出得到的 .json 文件。',
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    return {
      ok: false,
      error: '存档 JSON 解析失败：文件内容已损坏或不完整，未改动当前窗台。',
    };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, error: '存档格式不正确，未改动当前窗台。' };
  }

  const obj = parsed as Record<string, unknown>;
  if (typeof obj.app !== 'string') {
    return {
      ok: false,
      error: '缺少游戏标识，无法确认为《拾光窗台》的有效存档。',
    };
  }
  if (obj.app !== SAVE_APP_ID) {
    return {
      ok: false,
      error: `这份存档属于其他游戏（${obj.app}），无法导入到《拾光窗台》。`,
    };
  }

  if (obj.schemaVersion !== SAVE_SCHEMA_VERSION) {
    return {
      ok: false,
      error: `不支持的存档结构版本（${String(obj.schemaVersion)}），未改动当前窗台。`,
    };
  }

  if (typeof obj.checksum !== 'string' || !/^[0-9a-f]{8}$/i.test(obj.checksum)) {
    return {
      ok: false,
      error: '存档缺少有效校验码，无法安全导入。',
    };
  }

  if (!obj.data || typeof obj.data !== 'object' || Array.isArray(obj.data)) {
    return {
      ok: false,
      error: '存档核心数据缺失，无法导入。',
    };
  }

  const rawData = obj.data as Record<string, unknown>;
  const hasRequiredCore =
    typeof rawData.dew === 'number' &&
    Number.isFinite(rawData.dew) &&
    Array.isArray(rawData.ownedPlantIds) &&
    Array.isArray(rawData.ownedPotIds) &&
    Array.isArray(rawData.unlockedSlotIds) &&
    rawData.placements !== null &&
    typeof rawData.placements === 'object' &&
    !Array.isArray(rawData.placements);

  if (!hasRequiredCore) {
    return {
      ok: false,
      error: '存档数据字段不完整或已损坏，未改动当前窗台。',
    };
  }

  const expectedChecksum = fnv1a32Hex(canonicalStringify(obj.data));
  if (obj.checksum.toLowerCase() !== expectedChecksum) {
    return {
      ok: false,
      error: '存档校验未通过：数据可能被篡改或复制不完整，已拒绝导入且未改动当前窗台。',
    };
  }

  const normalizedData = normalizeGardenState(rawData as Partial<GardenSaveState>);
  // Update lastSavedAt to now upon import so offline progress doesn't jump unexpectedly
  normalizedData.lastSavedAt = Date.now();
  const summary = buildSaveSummary(normalizedData);
  const exportedAt =
    typeof obj.exportedAt === 'string' && !Number.isNaN(Date.parse(obj.exportedAt))
      ? obj.exportedAt
      : new Date().toISOString();

  const envelope: GardenSaveEnvelope = {
    app: SAVE_APP_ID,
    schemaVersion: SAVE_SCHEMA_VERSION,
    exportedAt,
    checksum: expectedChecksum,
    summary,
    data: normalizedData,
  };

  return {
    ok: true,
    envelope,
    normalizedData,
    summary,
    exportedAt,
  };
}

/** Writes validated & normalized imported state to localStorage with fresh timestamp */
export function writeImportedSave(data: GardenSaveState): void {
  saveGardenState({
    ...data,
    lastSavedAt: Date.now(),
  });
}

export function formatExportTimeDisplay(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '未知时间';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
