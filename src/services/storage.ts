import { PRESET_RECORDS } from '../data/presetCatalog';
import type { RatedWorkRecord } from '../types/rating';

export const STORAGE_KEY = 'galscale:records:v5';
export const SEEDED_KEY = 'galscale:seeded:v5';
const LEGACY_KEYS = ['galscale:records:v4', 'galscale:records:v3', 'galscale:records:v2'];

function migrateUserRecordsFromLegacy(): RatedWorkRecord[] {
  const collected: RatedWorkRecord[] = [];
  const seenIds = new Set<string>();

  for (const legacyKey of LEGACY_KEYS) {
    try {
      const raw = localStorage.getItem(legacyKey);
      if (!raw) continue;
      const parsed = JSON.parse(raw) as RatedWorkRecord[];
      if (!Array.isArray(parsed)) continue;
      for (const item of parsed) {
        if (!item || !item.work?.id || seenIds.has(item.work.id)) continue;
        if (item.work.id.startsWith('sample-')) continue;
        const hasAnyScore = Object.values(item.rating?.scores ?? {}).some(
          (v) => typeof v === 'number'
        );
        const isOldPreset =
          item.work.id.startsWith('top10-') || item.work.id.startsWith('preset-');
        // Preserve user-created works and any preset work the user already started rating;
        // cleanly drop unrated legacy presets so they are replaced by the latest PC-first catalog.
        if (!isOldPreset || hasAnyScore) {
          seenIds.add(item.work.id);
          collected.push(item);
        }
      }
    } catch {
      // ignore malformed legacy entries
    }
  }
  return collected;
}

export function loadRecords(): RatedWorkRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as RatedWorkRecord[];
      if (Array.isArray(parsed)) {
        return parsed;
      }
    }

    const alreadySeeded = localStorage.getItem(SEEDED_KEY);
    if (!alreadySeeded) {
      const userRecords = migrateUserRecordsFromLegacy();
      const seenIds = new Set(userRecords.map((r) => r.work.id));
      const seenVndb = new Set(
        userRecords.map((r) => r.work.externalIds.vndbId).filter(Boolean)
      );
      const merged = [
        ...userRecords,
        ...PRESET_RECORDS.filter(
          (preset) =>
            !seenIds.has(preset.work.id) &&
            (!preset.work.externalIds.vndbId || !seenVndb.has(preset.work.externalIds.vndbId))
        ),
      ];
      localStorage.setItem(SEEDED_KEY, '1');
      localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
      return merged;
    }

    return [];
  } catch {
    return [];
  }
}

export function saveRecords(records: RatedWorkRecord[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
    localStorage.setItem(SEEDED_KEY, '1');
  } catch (err) {
    console.error('Failed to persist GalScale records:', err);
  }
}

export interface BackupPayload {
  app: 'galscale';
  schemaVersion: 5;
  exportedAt: string;
  records: RatedWorkRecord[];
}

export function exportRecordsToJson(records: RatedWorkRecord[]): string {
  const payload: BackupPayload = {
    app: 'galscale',
    schemaVersion: 5,
    exportedAt: new Date().toISOString(),
    records,
  };
  return JSON.stringify(payload, null, 2);
}

export function parseImportedRecords(jsonText: string): RatedWorkRecord[] {
  const parsed = JSON.parse(jsonText) as Partial<BackupPayload> | RatedWorkRecord[];
  const list = Array.isArray(parsed) ? parsed : parsed.records;
  if (!Array.isArray(list)) {
    throw new Error('无效的备份文件格式：缺少 records 数组');
  }
  const valid = list.filter(
    (item): item is RatedWorkRecord =>
      Boolean(item && item.work?.id && item.work?.title && item.rating?.scores)
  );
  if (valid.length === 0 && list.length > 0) {
    throw new Error('备份文件中没有识别到有效的评分记录');
  }
  return valid;
}
