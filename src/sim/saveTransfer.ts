import type { GardenSaveState } from '../types';
import {
  normalizeGardenState,
  saveGardenState,
  serializeGardenState,
} from './storage';

export const SAVE_APP_ID = 'window-garden';
export const SAVE_SCHEMA_VERSION = 1;
export const SAVE_CODE_PREFIX = 'WGARD1:';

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
  const bytes = new TextEncoder().encode(text);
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

function base64UrlToBytes(b64url: string): Uint8Array {
  const normalized = b64url.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (normalized.length % 4)) % 4;
  const padded = normalized + '='.repeat(padLen);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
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

export function encodeSaveCode(state: GardenSaveState): string {
  const envelope = buildSaveEnvelope(state);
  const utf8 = new TextEncoder().encode(JSON.stringify(envelope));
  return `${SAVE_CODE_PREFIX}${bytesToBase64Url(utf8)}`;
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

export function parseSaveImport(rawInput: string): SaveImportResult {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { ok: false, error: '请先粘贴存档码，或选择一个 .json 存档文件。' };
  }

  let jsonText: string;
  if (trimmed.startsWith(SAVE_CODE_PREFIX)) {
    const payload = trimmed.slice(SAVE_CODE_PREFIX.length).replace(/\s+/g, '');
    if (!payload) {
      return { ok: false, error: '存档码内容为空，请确认复制完整。' };
    }
    try {
      const bytes = base64UrlToBytes(payload);
      jsonText = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    } catch {
      return {
        ok: false,
        error: '存档码解码失败：内容可能被截断或混入了多余字符，未改动当前窗台。',
      };
    }
  } else if (trimmed.startsWith('{')) {
    jsonText = trimmed;
  } else {
    const prefixMatch = trimmed.match(/^([A-Z0-9_-]{3,16}):/);
    if (prefixMatch && prefixMatch[1] !== 'WGARD1') {
      return {
        ok: false,
        error: `这份存档码来自其他游戏（${prefixMatch[1]}），无法导入到《拾光窗台》。`,
      };
    }
    return {
      ok: false,
      error: '无法识别的存档格式：请粘贴以 WGARD1: 开头的存档码，或导出得到的 .json 文件。',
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
