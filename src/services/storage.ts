import { TOP10_PRESET_RECORDS } from '../data/top10Works';
import type { RatedWorkRecord } from '../types/rating';

export const STORAGE_KEY = 'galscale:records:v3';
export const SEEDED_KEY = 'galscale:seeded:v3';
const LEGACY_V2_KEY = 'galscale:records:v2';

function migrateUserRecordsFromV2(): RatedWorkRecord[] {
  try {
    const raw = localStorage.getItem(LEGACY_V2_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as RatedWorkRecord[];
    if (!Array.isArray(parsed)) return [];
    // Preserve only real user-added/rated records (exclude old sample-* mock entries)
    return parsed.filter(
      (item) => item && item.work?.id && !item.work.id.startsWith('sample-')
    );
  } catch {
    return [];
  }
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
      const userRecords = migrateUserRecordsFromV2();
      const seenVndb = new Set(
        userRecords.map((r) => r.work.externalIds.vndbId).filter(Boolean)
      );
      const merged = [
        ...userRecords,
        ...TOP10_PRESET_RECORDS.filter(
          (preset) => !preset.work.externalIds.vndbId || !seenVndb.has(preset.work.externalIds.vndbId)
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
  schemaVersion: 3;
  exportedAt: string;
  records: RatedWorkRecord[];
}

export function exportRecordsToJson(records: RatedWorkRecord[]): string {
  const payload: BackupPayload = {
    app: 'galscale',
    schemaVersion: 3,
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
