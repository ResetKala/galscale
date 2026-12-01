import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Download,
  Edit3,
  GitCompareArrows,
  Library,
  Plus,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { CompareView } from './components/CompareView';
import { RatingDetailView } from './components/RatingDetailView';
import { RatingWorkbench } from './components/RatingWorkbench';
import { TemplateGuideView } from './components/TemplateGuideView';
import { WorkSetupModal } from './components/WorkSetupModal';
import { ACTIVE_TEMPLATE, calculateScore } from './engine/scoring';
import {
  getCategoryShort,
  getTierLabel,
  getWorkTitle,
  type Locale,
  useI18n,
} from './i18n';
import { fetchBangumiBatchByIds, hasBangumiToken } from './services/bangumi';
import { decodeShareFromHash } from './services/shareCodec';
import {
  exportRecordsToJson,
  loadRecords,
  parseImportedRecords,
  saveRecords,
} from './services/storage';
import { fetchVndbBatchByIds } from './services/vndb';
import type { RatedWorkRecord, RatingEntry, WorkMeta } from './types/rating';

type AppView =
  | { type: 'library' }
  | { type: 'rate'; workId: string }
  | { type: 'detail'; workId: string }
  | { type: 'shared'; record: RatedWorkRecord }
  | { type: 'compare'; initialLeftId?: string }
  | { type: 'guide' };

const LOCALE_OPTIONS: Array<{ id: Locale; label: string }> = [
  { id: 'zh', label: '简中' },
  { id: 'ja', label: '日本語' },
  { id: 'en', label: 'EN' },
];

function getExternalCompositeScore(work: WorkMeta): number {
  const es = work.externalScores?.erogamescapeMedian;
  const bgm = work.externalScores?.bangumiRating;
  const vndb = work.externalScores?.vndbRating;
  const values: number[] = [];
  if (typeof es === 'number') values.push(es / 10);
  if (typeof bgm === 'number') values.push(bgm);
  if (typeof vndb === 'number') values.push(vndb);
  if (values.length === 0) return 0;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

export const App: React.FC = () => {
  const { locale, setLocale, t } = useI18n();
  const [records, setRecords] = useState<RatedWorkRecord[]>(() => loadRecords());
  const [view, setView] = useState<AppView>(() => {
    const shared = decodeShareFromHash(window.location.hash);
    return shared ? { type: 'shared', record: shared } : { type: 'library' };
  });

  const [setupModal, setSetupModal] = useState<{ open: boolean; editingWork?: WorkMeta }>({
    open: false,
  });
  const [searchText, setSearchText] = useState('');
  const [filterStatus, setFilterStatus] = useState<'all' | 'rated' | 'unrated'>('all');
  const [filterGameplay, setFilterGameplay] = useState<'all' | 'none' | 'has'>('all');
  const [sortBy, setSortBy] = useState<'personal' | 'external' | 'updated'>('personal');
  const [toast, setToast] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const hydratedRef = useRef(false);

  useEffect(() => {
    saveRecords(records);
  }, [records]);

  // Hydrate missing covers & live VNDB / Bangumi metadata once on startup
  useEffect(() => {
    if (hydratedRef.current) return;
    hydratedRef.current = true;

    const vndbIds = records
      .filter((r) => r.work.externalIds.vndbId && (!r.work.coverUrl || !r.work.externalScores?.vndbVotes))
      .map((r) => r.work.externalIds.vndbId!)
      .slice(0, 25);

    if (vndbIds.length > 0) {
      fetchVndbBatchByIds(vndbIds)
        .then((hydratedMap) => {
          if (Object.keys(hydratedMap).length === 0) return;
          setRecords((prev) =>
            prev.map((rec) => {
              const vId = rec.work.externalIds.vndbId;
              if (!vId) return rec;
              const info = hydratedMap[vId];
              if (!info) return rec;
              return {
                ...rec,
                work: {
                  ...rec.work,
                  coverUrl: rec.work.coverUrl || info.coverUrl,
                  externalIds: {
                    ...rec.work.externalIds,
                    erogamescapeId:
                      rec.work.externalIds.erogamescapeId ?? info.erogamescapeId,
                  },
                  externalScores: {
                    ...rec.work.externalScores,
                    vndbRating: info.vndbRating ?? rec.work.externalScores?.vndbRating,
                    vndbVotes: info.vndbVotes ?? rec.work.externalScores?.vndbVotes,
                  },
                },
              };
            })
          );
        })
        .catch(() => {
          // Offline or network blocked: keep local fallback cover gracefully
        });
    }

    if (hasBangumiToken()) {
      const bgmIds = records
        .filter((r) => r.work.externalIds.bangumiId && !r.work.externalScores?.bangumiRating)
        .map((r) => r.work.externalIds.bangumiId!)
        .slice(0, 25);

      if (bgmIds.length > 0) {
        fetchBangumiBatchByIds(bgmIds)
          .then((bgmMap) => {
            if (Object.keys(bgmMap).length === 0) return;
            setRecords((prev) =>
              prev.map((rec) => {
                const bId = rec.work.externalIds.bangumiId;
                if (!bId) return rec;
                const info = bgmMap[bId];
                if (!info) return rec;
                return {
                  ...rec,
                  work: {
                    ...rec.work,
                    externalScores: {
                      ...rec.work.externalScores,
                      bangumiRating: info.bangumiRating ?? rec.work.externalScores?.bangumiRating,
                      bangumiVotes: info.bangumiVotes ?? rec.work.externalScores?.bangumiVotes,
                      bangumiRank: info.bangumiRank ?? rec.work.externalScores?.bangumiRank,
                    },
                  },
                };
              })
            );
          })
          .catch(() => {
            // ignore network errors
          });
      }
    }
  }, [records]);

  useEffect(() => {
    const onHashChange = () => {
      const shared = decodeShareFromHash(window.location.hash);
      if (shared) {
        setView({ type: 'shared', record: shared });
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3200);
  };

  const clearShareHash = () => {
    if (window.location.hash.startsWith('#share=')) {
      window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
    }
  };

  const handleConfirmWork = (work: WorkMeta) => {
    const existing = records.find((r) => r.work.id === work.id);
    if (existing) {
      setRecords((prev) => prev.map((r) => (r.work.id === work.id ? { ...r, work } : r)));
      setSetupModal({ open: false });
      showToast('已更新作品信息与事实开关');
      return;
    }

    const now = new Date().toISOString();
    const newRecord: RatedWorkRecord = {
      work,
      rating: {
        id: `rating-${Date.now()}`,
        workId: work.id,
        templateVersion: ACTIVE_TEMPLATE.version,
        completion: 'all_routes',
        scores: {},
        notes: {},
        caps: [],
        overallComment: '',
        ratedAt: now,
        updatedAt: now,
      },
    };
    setRecords((prev) => [newRecord, ...prev]);
    setSetupModal({ open: false });
    clearShareHash();
    setView({ type: 'rate', workId: work.id });
  };

  const handleUpdateRating = (workId: string, nextRating: RatingEntry) => {
    setRecords((prev) =>
      prev.map((r) => (r.work.id === workId ? { ...r, rating: nextRating } : r))
    );
  };

  const handleDeleteRecord = (workId: string, title: string) => {
    if (!window.confirm(`确定删除《${title}》的本地记录？`)) return;
    setRecords((prev) => prev.filter((r) => r.work.id !== workId));
    if (
      (view.type === 'rate' || view.type === 'detail') &&
      view.workId === workId
    ) {
      setView({ type: 'library' });
    }
  };

  const handleExportJson = () => {
    const content = exportRecordsToJson(records);
    const blob = new Blob([content], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `galscale-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`已导出 ${records.length} 条记录`);
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const imported = parseImportedRecords(text);
      setRecords((prev) => {
        const map = new Map(prev.map((r) => [r.work.id, r]));
        for (const item of imported) {
          map.set(item.work.id, item);
        }
        return Array.from(map.values());
      });
      showToast(`已导入 ${imported.length} 条记录`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : '导入失败');
    } finally {
      e.target.value = '';
    }
  };

  const enrichedRecords = useMemo(() => {
    return records
      .map((rec) => ({
        record: rec,
        calc: calculateScore({
          flags: rec.work.flags,
          scores: rec.rating.scores,
          caps: rec.rating.caps,
        }),
      }))
      .filter(({ record, calc }) => {
        const isRated = calc.finalScore !== null;
        if (filterStatus === 'rated' && !isRated) return false;
        if (filterStatus === 'unrated' && isRated) return false;
        if (filterGameplay === 'none' && record.work.flags.gameplay !== 'none') return false;
        if (filterGameplay === 'has' && record.work.flags.gameplay === 'none') return false;

        const q = searchText.trim().toLowerCase();
        if (!q) return true;
        return [
          record.work.title,
          record.work.originalTitle,
          record.work.localizedTitles?.zh,
          record.work.localizedTitles?.ja,
          record.work.localizedTitles?.en,
          record.work.developer,
          ...record.work.aliases,
        ]
          .filter(Boolean)
          .some((field) => field!.toLowerCase().includes(q));
      })
      .sort((a, b) => {
        if (sortBy === 'personal') {
          const scoreDiff = (b.calc.finalScore ?? -1) - (a.calc.finalScore ?? -1);
          if (scoreDiff !== 0) return scoreDiff;
          return getExternalCompositeScore(b.record.work) - getExternalCompositeScore(a.record.work);
        }
        if (sortBy === 'external') {
          return getExternalCompositeScore(b.record.work) - getExternalCompositeScore(a.record.work);
        }
        return b.record.rating.updatedAt.localeCompare(a.record.work.updatedAt);
      });
  }, [records, searchText, filterStatus, filterGameplay, sortBy]);

  const ratedCount = useMemo(
    () =>
      records.filter(
        (r) =>
          calculateScore({
            flags: r.work.flags,
            scores: r.rating.scores,
            caps: r.rating.caps,
          }).finalScore !== null
      ).length,
    [records]
  );

  const activeRecord =
    view.type === 'rate' || view.type === 'detail'
      ? records.find((r) => r.work.id === view.workId)
      : undefined;

  return (
    <div className="min-h-screen text-[#1c2434]">
      {/* Top 3px Sakura Ribbon + Deep Navy Header */}
      <header className="sticky top-0 z-40 border-b border-[#111827] bg-[#192236] text-white shadow-sm">
        <div className="h-[3px] w-full bg-[#e04868]" />
        <div className="mx-auto flex h-[54px] max-w-6xl items-center justify-between gap-2 px-4 sm:px-6">
          {/* Brand */}
          <button
            type="button"
            onClick={() => {
              clearShareHash();
              setView({ type: 'library' });
            }}
            className="flex items-center gap-2.5 text-left"
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded border border-white/15 bg-[#111827]">
              <svg viewBox="0 0 32 32" className="h-4.5 w-4.5" aria-hidden="true">
                <path
                  d="M6 23L16 7l10 16H6z"
                  fill="none"
                  stroke="#ffffff"
                  strokeWidth="2.4"
                  strokeLinejoin="round"
                />
                <circle cx="16" cy="18.5" r="2.4" fill="#e04868" />
              </svg>
            </div>
            <div>
              <div className="flex items-baseline gap-2">
                <span className="font-score text-base font-bold tracking-wide text-white">
                  GalScale
                </span>
                <span className="hidden rounded border border-white/15 bg-white/10 px-1.5 py-0.5 font-score text-[10px] font-semibold text-[#f3a6b6] sm:inline">
                  v{ACTIVE_TEMPLATE.version}
                </span>
              </div>
              <div className="hidden text-[10px] text-white/55 sm:block">
                {t.brandSubtitle}
              </div>
            </div>
          </button>

          {/* Navigation */}
          <nav className="flex items-center gap-1">
            {(
              [
                { id: 'library', label: t.navLibrary, icon: Library },
                { id: 'compare', label: t.navCompare, icon: GitCompareArrows },
                { id: 'guide', label: t.navGuide, icon: BookOpen },
              ] as const
            ).map((nav) => {
              const Icon = nav.icon;
              const active =
                (nav.id === 'library' &&
                  (view.type === 'library' || view.type === 'rate' || view.type === 'detail')) ||
                view.type === nav.id;
              return (
                <button
                  key={nav.id}
                  type="button"
                  onClick={() => {
                    clearShareHash();
                    setView({ type: nav.id });
                  }}
                  className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1.5 text-xs font-medium transition sm:px-3 ${
                    active
                      ? 'bg-white/15 text-white ring-1 ring-white/20'
                      : 'text-white/65 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span className="hidden md:inline">{nav.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Right Controls: Language Switcher + Add Work */}
          <div className="flex items-center gap-2">
            <div
              className="inline-flex rounded border border-white/15 bg-[#111827] p-0.5"
              role="group"
              aria-label="Language"
            >
              {LOCALE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setLocale(opt.id)}
                  className={`rounded-[3px] px-2 py-1 text-[10.5px] font-semibold transition ${
                    locale === opt.id
                      ? 'bg-white text-[#192236]'
                      : 'text-white/65 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setSetupModal({ open: true })}
              className="inline-flex items-center gap-1.5 rounded bg-[#e04868] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#c43252] sm:px-3.5"
            >
              <Plus className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{t.addWork}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="mx-auto max-w-6xl px-4 pt-5 sm:px-6">
        {view.type === 'library' && (
          <div className="space-y-4 pb-14">
            {/* Database Header Strip */}
            <section className="acg-panel flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <h1 className="text-base font-bold text-[#1c2434]">{t.libraryTitle}</h1>
                <span className="text-xs text-[#536078]">
                  {t.libraryStatsPrefix}{' '}
                  <strong className="font-score text-[#1c2434]">{records.length}</strong>{' '}
                  {t.libraryStatsUnit}（{t.libraryStatsRated}{' '}
                  <strong className="font-score text-[#e04868]">{ratedCount}</strong>）{' '}
                  {t.libraryStatsSuffix}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/json"
                  onChange={handleImportJson}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded border border-[#dfe4ec] bg-[#f8f9fc] px-2.5 py-1 text-xs font-medium text-[#536078] transition hover:border-[#192236] hover:text-[#1c2434]"
                >
                  <Upload className="h-3.5 w-3.5" />
                  {t.importJson}
                </button>
                <button
                  type="button"
                  onClick={handleExportJson}
                  disabled={records.length === 0}
                  className="inline-flex items-center gap-1.5 rounded border border-[#dfe4ec] bg-[#f8f9fc] px-2.5 py-1 text-xs font-medium text-[#536078] transition hover:border-[#192236] hover:text-[#1c2434] disabled:opacity-40"
                >
                  <Download className="h-3.5 w-3.5" />
                  {t.exportJson}
                </button>
              </div>
            </section>

            {/* Filter Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="relative min-w-[200px] flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#8490a6]" />
                <input
                  type="text"
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                  placeholder={t.searchPlaceholder}
                  className="w-full rounded border border-[#dfe4ec] bg-white py-1.5 pr-3 pl-9 text-xs text-[#1c2434] outline-none transition focus:border-[#192236]"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs">
                {/* Rated / Unrated filter */}
                <div className="inline-flex rounded border border-[#dfe4ec] bg-white p-0.5">
                  {(
                    [
                      { id: 'all', label: t.statusAll },
                      { id: 'rated', label: t.statusRated },
                      { id: 'unrated', label: t.statusUnrated },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setFilterStatus(f.id)}
                      className={`rounded-[3px] px-2.5 py-1 text-[11px] font-medium transition ${
                        filterStatus === f.id
                          ? 'bg-[#e04868] text-white'
                          : 'text-[#536078] hover:text-[#1c2434]'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                {/* Gameplay filter */}
                <div className="inline-flex rounded border border-[#dfe4ec] bg-white p-0.5">
                  {(
                    [
                      { id: 'all', label: t.filterAll },
                      { id: 'none', label: t.filterNovel },
                      { id: 'has', label: t.filterGameplay },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setFilterGameplay(f.id)}
                      className={`rounded-[3px] px-2.5 py-1 text-[11px] font-medium transition ${
                        filterGameplay === f.id
                          ? 'bg-[#192236] text-white'
                          : 'text-[#536078] hover:text-[#1c2434]'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                <select
                  value={sortBy}
                  onChange={(e) =>
                    setSortBy(e.target.value as 'personal' | 'external' | 'updated')
                  }
                  className="rounded border border-[#dfe4ec] bg-white px-2.5 py-1.5 text-xs font-medium text-[#536078] outline-none focus:border-[#192236]"
                >
                  <option value="personal">{t.sortPersonal}</option>
                  <option value="external">{t.sortExternal}</option>
                  <option value="updated">{t.sortUpdated}</option>
                </select>
              </div>
            </div>

            {/* Database Cards Grid */}
            {enrichedRecords.length === 0 ? (
              <div className="acg-panel border-dashed px-6 py-16 text-center">
                <p className="text-sm font-bold text-[#1c2434]">{t.emptyLibraryTitle}</p>
                <p className="mt-1 text-xs text-[#536078]">{t.emptyLibraryHint}</p>
                <button
                  type="button"
                  onClick={() => setSetupModal({ open: true })}
                  className="mt-4 inline-flex items-center gap-1.5 rounded bg-[#e04868] px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-[#c43252]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {t.emptyLibraryCta}
                </button>
              </div>
            ) : (
              <div className="grid gap-3.5 md:grid-cols-2">
                {enrichedRecords.map(({ record, calc }) => {
                  const displayTitle = getWorkTitle(record.work, locale);
                  const isRated = calc.finalScore !== null;
                  const subTitle =
                    record.work.originalTitle && record.work.originalTitle !== displayTitle
                      ? record.work.originalTitle
                      : undefined;

                  return (
                    <article
                      key={record.work.id}
                      className="acg-panel group flex flex-col justify-between overflow-hidden transition hover:border-[#9fb0c9]"
                    >
                      <div className="p-4">
                        <div className="flex items-start justify-between gap-3">
                          {/* Cover Poster + Title Block */}
                          <div className="flex min-w-0 items-start gap-3.5">
                            {record.work.coverUrl ? (
                              <img
                                src={record.work.coverUrl}
                                alt={displayTitle}
                                className="h-24 w-[68px] shrink-0 rounded-[4px] border border-[#dfe4ec] object-cover"
                                loading="lazy"
                              />
                            ) : (
                              <div className="relative flex h-24 w-[68px] shrink-0 flex-col justify-between overflow-hidden rounded-[4px] border border-[#111827] bg-[#192236] p-1.5 text-white">
                                <span className="h-[2px] w-full bg-[#e04868]" />
                                <span className="line-clamp-2 text-[10px] leading-tight font-bold text-white/85">
                                  {displayTitle}
                                </span>
                                <span className="font-score text-[9px] text-white/45">
                                  {record.work.released?.slice(0, 4) ?? 'GAL'}
                                </span>
                              </div>
                            )}

                            <div className="min-w-0">
                              <h2
                                onClick={() =>
                                  setView({
                                    type: isRated ? 'detail' : 'rate',
                                    workId: record.work.id,
                                  })
                                }
                                className="cursor-pointer truncate text-[15px] font-bold text-[#1c2434] transition group-hover:text-[#e04868]"
                              >
                                {displayTitle}
                              </h2>
                              {(subTitle || record.work.developer) && (
                                <p className="mt-0.5 truncate text-[11px] text-[#536078]">
                                  {subTitle ? `${subTitle} · ` : ''}
                                  {record.work.developer}
                                  {record.work.released ? ` (${record.work.released.slice(0, 4)})` : ''}
                                </p>
                              )}

                              {/* Spec Chips */}
                              <div className="mt-2 flex flex-wrap gap-1 text-[10px]">
                                <span className="rounded-[3px] border border-[#dfe4ec] bg-[#f8f9fc] px-1.5 py-0.5 font-medium text-[#536078]">
                                  {record.work.flags.gameplay === 'core'
                                    ? t.coreGameplay
                                    : record.work.flags.gameplay === 'aux'
                                      ? t.auxGameplay
                                      : t.pureNovel}
                                </span>
                                <span className="rounded-[3px] border border-[#dfe4ec] bg-[#f8f9fc] px-1.5 py-0.5 font-medium text-[#536078]">
                                  {record.work.flags.adult ? t.adultTag : t.allAgesTag}
                                </span>
                                <span className="rounded-[3px] border border-[#dfe4ec] bg-[#f8f9fc] px-1.5 py-0.5 font-score font-medium text-[#536078]">
                                  {calc.totalScoredItems}/{calc.totalActiveItems} {t.itemsSuffix}
                                </span>
                              </div>

                              {/* External reference scores */}
                              {(record.work.externalScores?.erogamescapeMedian ||
                                record.work.externalScores?.bangumiRating ||
                                record.work.externalScores?.vndbRating) && (
                                <div className="mt-1.5 flex flex-wrap gap-2 font-score text-[10.5px] text-[#536078]">
                                  {record.work.externalScores?.erogamescapeMedian && (
                                    <span>
                                      ES <strong>{record.work.externalScores.erogamescapeMedian}</strong>
                                    </span>
                                  )}
                                  {record.work.externalScores?.bangumiRating && (
                                    <span>
                                      BGM{' '}
                                      <strong>
                                        {record.work.externalScores.bangumiRating.toFixed(1)}
                                      </strong>
                                    </span>
                                  )}
                                  {record.work.externalScores?.vndbRating && (
                                    <span>
                                      VNDB{' '}
                                      <strong>
                                        {record.work.externalScores.vndbRating.toFixed(1)}
                                      </strong>
                                    </span>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>

                          {/* Corner Score Stamp */}
                          <div className="shrink-0 text-right">
                            {isRated ? (
                              <div className="rounded border border-[#dfe4ec] bg-[#f8f9fc] px-2.5 py-1.5">
                                <div
                                  className="font-score text-2xl font-bold leading-none"
                                  style={{ color: calc.tier?.color ?? '#1c2434' }}
                                >
                                  {calc.score100}
                                  <span className="ml-0.5 text-[11px] font-normal text-[#8490a6]">
                                    {t.ptsUnit}
                                  </span>
                                </div>
                                <div className="mt-1 flex items-center justify-end gap-1">
                                  <span className="font-score text-[11px] font-semibold text-[#536078]">
                                    {calc.finalScore?.toFixed(1)}
                                  </span>
                                  {calc.tier && (
                                    <span
                                      className="rounded-[3px] px-1.5 py-0.5 text-[10px] font-bold text-white"
                                      style={{ backgroundColor: calc.tier.color }}
                                    >
                                      {getTierLabel(calc.tier.rank, locale)}
                                    </span>
                                  )}
                                </div>
                              </div>
                            ) : (
                              <div className="rounded border border-dashed border-[#c8d1df] bg-[#f8f9fc] px-2.5 py-2 text-center">
                                <div className="text-[11px] font-semibold text-[#8490a6]">
                                  {t.unratedBadge}
                                </div>
                              </div>
                            )}
                          </div>
                        </div>

                        {/* 6-Cell Category Strip */}
                        <div className="mt-3.5 grid grid-cols-6 divide-x divide-[#dfe4ec] overflow-hidden rounded border border-[#dfe4ec] bg-[#f8f9fc]">
                          {calc.categories
                            .filter((c) => c.applicable)
                            .slice(0, 6)
                            .map((cat) => (
                              <div key={cat.id} className="px-1 py-1.5 text-center">
                                <div className="truncate text-[10px] text-[#8490a6]">
                                  {getCategoryShort(cat.id, locale)}
                                </div>
                                <div className="mt-0.5 font-score text-xs font-bold text-[#1c2434]">
                                  {cat.score !== null ? cat.score.toFixed(1) : '--'}
                                </div>
                              </div>
                            ))}
                        </div>

                        {record.rating.overallComment.trim() && (
                          <p className="mt-2.5 line-clamp-2 text-xs leading-relaxed text-[#536078]">
                            {record.rating.overallComment.trim()}
                          </p>
                        )}
                      </div>

                      {/* Card Footer */}
                      <div className="flex items-center justify-between border-t border-[#edf0f5] bg-[#f8f9fc] px-4 py-2">
                        <span className="font-score text-[11px] text-[#8490a6]">
                          {record.rating.updatedAt.slice(0, 10)}
                        </span>
                        <div className="flex items-center gap-1.5">
                          {isRated && (
                            <button
                              type="button"
                              onClick={() => setView({ type: 'detail', workId: record.work.id })}
                              className="rounded border border-[#dfe4ec] bg-white px-2.5 py-1 text-[11px] font-medium text-[#1c2434] transition hover:border-[#192236]"
                            >
                              {t.detailBtn}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setView({ type: 'rate', workId: record.work.id })}
                            className={`inline-flex items-center gap-1 rounded px-2.5 py-1 text-[11px] font-semibold text-white transition ${
                              isRated
                                ? 'bg-[#192236] hover:bg-[#e04868]'
                                : 'bg-[#e04868] hover:bg-[#c43252]'
                            }`}
                          >
                            <Edit3 className="h-3 w-3" />
                            {isRated ? t.rateBtn : t.startRateBtn}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteRecord(record.work.id, displayTitle)}
                            className="rounded p-1 text-[#8490a6] transition hover:bg-[#fdf0f3] hover:text-[#c82348]"
                            title={t.deleteTitle}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {view.type === 'rate' && activeRecord && (
          <RatingWorkbench
            record={activeRecord}
            onUpdateRating={(nextRating) => handleUpdateRating(activeRecord.work.id, nextRating)}
            onEditWorkMeta={() => setSetupModal({ open: true, editingWork: activeRecord.work })}
            onOpenDetail={() => setView({ type: 'detail', workId: activeRecord.work.id })}
            onBack={() => setView({ type: 'library' })}
          />
        )}

        {view.type === 'detail' && activeRecord && (
          <RatingDetailView
            record={activeRecord}
            onBack={() => setView({ type: 'library' })}
            onEdit={() => setView({ type: 'rate', workId: activeRecord.work.id })}
            onCompareWith={() => setView({ type: 'compare', initialLeftId: activeRecord.work.id })}
            onToast={showToast}
          />
        )}

        {view.type === 'shared' && (
          <RatingDetailView
            record={view.record}
            isSharedPreview
            onBack={() => {
              clearShareHash();
              setView({ type: 'library' });
            }}
            onSaveSharedToLibrary={() => {
              const cloned: RatedWorkRecord = {
                ...view.record,
                work: {
                  ...view.record.work,
                  id: `shared-${Date.now()}`,
                },
                rating: {
                  ...view.record.rating,
                  id: `rating-shared-${Date.now()}`,
                },
              };
              setRecords((prev) => [cloned, ...prev]);
              clearShareHash();
              setView({ type: 'detail', workId: cloned.work.id });
              showToast('已收录到你的本地作品库');
            }}
            onRateSameWorkFromShared={() => {
              const now = new Date().toISOString();
              const workId = `work-${Date.now()}`;
              const freshRecord: RatedWorkRecord = {
                work: {
                  ...view.record.work,
                  id: workId,
                  createdAt: now,
                  updatedAt: now,
                },
                rating: {
                  id: `rating-${Date.now()}`,
                  workId,
                  templateVersion: ACTIVE_TEMPLATE.version,
                  completion: 'all_routes',
                  scores: {},
                  notes: {},
                  caps: [],
                  overallComment: '',
                  ratedAt: now,
                  updatedAt: now,
                },
              };
              setRecords((prev) => [freshRecord, ...prev]);
              clearShareHash();
              setView({ type: 'rate', workId });
            }}
            onToast={showToast}
          />
        )}

        {view.type === 'compare' && (
          <CompareView records={records} initialLeftId={view.initialLeftId} />
        )}

        {view.type === 'guide' && <TemplateGuideView />}
      </main>

      {/* Work Search / Setup Modal */}
      {setupModal.open && (
        <WorkSetupModal
          initialWork={setupModal.editingWork}
          onClose={() => setSetupModal({ open: false })}
          onConfirm={handleConfirmWork}
        />
      )}

      {/* Toast Notification */}
      {toast && (
        <div className="fixed right-4 bottom-5 z-50 max-w-md rounded border border-[#111827] bg-[#192236] px-4 py-2.5 text-xs font-medium text-white shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
};

export default App;
