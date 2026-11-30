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
import { decodeShareFromHash } from './services/shareCodec';
import {
  exportRecordsToJson,
  loadRecords,
  parseImportedRecords,
  saveRecords,
} from './services/storage';
import type { RatedWorkRecord, RatingEntry, WorkMeta } from './types/rating';

type AppView =
  | { type: 'library' }
  | { type: 'rate'; workId: string }
  | { type: 'detail'; workId: string }
  | { type: 'shared'; record: RatedWorkRecord }
  | { type: 'compare'; initialLeftId?: string }
  | { type: 'guide' };

export const App: React.FC = () => {
  const [records, setRecords] = useState<RatedWorkRecord[]>(() => loadRecords());
  const [view, setView] = useState<AppView>(() => {
    const shared = decodeShareFromHash(window.location.hash);
    return shared ? { type: 'shared', record: shared } : { type: 'library' };
  });

  const [setupModal, setSetupModal] = useState<{ open: boolean; editingWork?: WorkMeta }>({
    open: false,
  });
  const [searchText, setSearchText] = useState('');
  const [filterGameplay, setFilterGameplay] = useState<'all' | 'none' | 'has'>('all');
  const [sortBy, setSortBy] = useState<'updated' | 'score'>('score');
  const [toast, setToast] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    saveRecords(records);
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
      showToast('已更新作品信息与事实开关，评分已按新开关实时重算');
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
    showToast(`已创建《${work.title}》，点选六档卡片即可快速打分`);
  };

  const handleUpdateRating = (workId: string, nextRating: RatingEntry) => {
    setRecords((prev) =>
      prev.map((r) => (r.work.id === workId ? { ...r, rating: nextRating } : r))
    );
  };

  const handleDeleteRecord = (workId: string, title: string) => {
    if (!window.confirm(`确定删除《${title}》的本地评分记录吗？此操作无法撤销。`)) return;
    setRecords((prev) => prev.filter((r) => r.work.id !== workId));
    if (
      (view.type === 'rate' || view.type === 'detail') &&
      view.workId === workId
    ) {
      setView({ type: 'library' });
    }
    showToast(`已删除《${title}》`);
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
    showToast(`已导出 ${records.length} 条本地评分备份`);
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
      showToast(`成功导入 ${imported.length} 条评分记录`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : '导入备份失败');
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
      .filter(({ record }) => {
        if (filterGameplay === 'none' && record.work.flags.gameplay !== 'none') return false;
        if (filterGameplay === 'has' && record.work.flags.gameplay === 'none') return false;
        const q = searchText.trim().toLowerCase();
        if (!q) return true;
        return [
          record.work.title,
          record.work.originalTitle,
          record.work.developer,
          ...record.work.aliases,
        ]
          .filter(Boolean)
          .some((field) => field!.toLowerCase().includes(q));
      })
      .sort((a, b) => {
        if (sortBy === 'score') {
          return (b.calc.finalScore ?? -1) - (a.calc.finalScore ?? -1);
        }
        return b.record.rating.updatedAt.localeCompare(a.record.rating.updatedAt);
      });
  }, [records, searchText, filterGameplay, sortBy]);

  const activeRecord =
    view.type === 'rate' || view.type === 'detail'
      ? records.find((r) => r.work.id === view.workId)
      : undefined;

  return (
    <div className="min-h-screen bg-[#f6f4ef] text-[#1c212b]">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 border-b border-[#e3dfd6] bg-[#f6f4ef]/90 backdrop-blur-md">
        <div className="mx-auto flex h-[60px] max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          {/* Brand */}
          <button
            type="button"
            onClick={() => {
              clearShareHash();
              setView({ type: 'library' });
            }}
            className="flex items-center gap-2.5 text-left"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#1c212b] shadow-xs">
              <svg viewBox="0 0 32 32" className="h-5 w-5" aria-hidden="true">
                <path
                  d="M7 23L16 7l9 16H7z"
                  fill="none"
                  stroke="#e85d4a"
                  strokeWidth="2.6"
                  strokeLinejoin="round"
                />
                <circle cx="16" cy="18" r="2.4" fill="#f7f4ee" />
              </svg>
            </div>
            <div>
              <div className="flex items-baseline gap-1.5">
                <span className="text-base font-black tracking-tight text-[#1c212b]">
                  GalScale
                </span>
                <span className="hidden rounded bg-[#efece5] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#5b6475] sm:inline">
                  v{ACTIVE_TEMPLATE.version}
                </span>
              </div>
              <div className="hidden text-[11px] text-[#737c8c] sm:block">
                Galgame 固定权重评分标尺
              </div>
            </div>
          </button>

          {/* Navigation */}
          <nav className="flex items-center gap-1 rounded-xl border border-[#e3dfd6] bg-white p-1">
            {(
              [
                { id: 'library', label: '评分库', icon: Library },
                { id: 'compare', label: '双作对比', icon: GitCompareArrows },
                { id: 'guide', label: '标尺说明', icon: BookOpen },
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
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${active
                      ? 'bg-[#1c212b] text-white'
                      : 'text-[#5b6475] hover:bg-[#f6f4ef] hover:text-[#1c212b]'
                    }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">{nav.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Primary Action */}
          <button
            type="button"
            onClick={() => setSetupModal({ open: true })}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#d94e3b] px-3.5 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-[#c2402e] sm:px-4 sm:text-sm"
          >
            <Plus className="h-4 w-4" />
            新建评分
          </button>
        </div>
      </header>

      {/* Main Container */}
      <main className="mx-auto max-w-6xl px-4 pt-6 sm:px-6">
        {view.type === 'library' && (
          <div className="space-y-5 pb-14">
            {/* Compact Hero / Toolbar */}
            <section className="flex flex-col gap-4 rounded-2xl border border-[#e3dfd6] bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h1 className="text-lg font-extrabold text-[#1c212b]">我的 Galgame 评分库</h1>
                <p className="mt-0.5 text-xs text-[#5b6475]">
                  v{ACTIVE_TEMPLATE.version} 三站对齐标尺（ES / Bangumi / VNDB）· 全部本地保存 · 共{' '}
                  <strong className="text-[#1c212b] tabular-nums">{records.length}</strong> 部作品
                </p>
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
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#d8d3c8] px-3 py-1.5 text-xs font-semibold text-[#5b6475] transition hover:border-[#1c212b] hover:text-[#1c212b]"
                >
                  <Upload className="h-3.5 w-3.5" />
                  导入 JSON
                </button>
                <button
                  type="button"
                  onClick={handleExportJson}
                  disabled={records.length === 0}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#d8d3c8] px-3 py-1.5 text-xs font-semibold text-[#5b6475] transition hover:border-[#1c212b] hover:text-[#1c212b] disabled:opacity-40"
                >
                  <Download className="h-3.5 w-3.5" />
                  备份 JSON
                </button>
              </div>
            </section>

            {/* Search & Filters */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="relative min-w-[220px] flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#8b92a1]" />
                <input
                  type="text"
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                  placeholder="筛选已评作品名、原名、社团..."
                  className="w-full rounded-xl border border-[#e3dfd6] bg-white py-2 pr-4 pl-10 text-sm outline-none transition focus:border-[#1c212b]"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs">
                <div className="inline-flex rounded-xl border border-[#e3dfd6] bg-white p-1">
                  {(
                    [
                      { id: 'all', label: '全部' },
                      { id: 'none', label: '纯阅读' },
                      { id: 'has', label: '含玩法' },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setFilterGameplay(f.id)}
                      className={`rounded-lg px-2.5 py-1 font-semibold transition ${filterGameplay === f.id
                          ? 'bg-[#1c212b] text-white'
                          : 'text-[#5b6475] hover:text-[#1c212b]'
                        }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as 'updated' | 'score')}
                  className="rounded-xl border border-[#e3dfd6] bg-white px-3 py-2 font-semibold text-[#5b6475] outline-none"
                >
                  <option value="score">按标准分排序</option>
                  <option value="updated">按更新时间排序</option>
                </select>
              </div>
            </div>

            {/* Cards Grid */}
            {enrichedRecords.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#d8d3c8] bg-white px-6 py-16 text-center">
                <p className="text-base font-bold text-[#1c212b]">还没有匹配的作品记录</p>
                <p className="mt-1 text-xs text-[#5b6475]">
                  点击右上角「新建评分」，可从 VNDB / Bangumi 检索或手动录入你推过的 Galgame。
                </p>
                <button
                  type="button"
                  onClick={() => setSetupModal({ open: true })}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#d94e3b] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#c2402e]"
                >
                  <Plus className="h-4 w-4" />
                  立即新建第一部作品
                </button>
              </div>
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {enrichedRecords.map(({ record, calc }) => (
                  <article
                    key={record.work.id}
                    className="group flex flex-col justify-between rounded-2xl border border-[#e3dfd6] bg-white p-5 transition hover:border-[#1c212b] hover:shadow-sm"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex min-w-0 items-start gap-3">
                          {record.work.coverUrl ? (
                            <img
                              src={record.work.coverUrl}
                              alt={record.work.title}
                              className="h-20 w-15 shrink-0 rounded-lg border border-[#efece5] object-cover"
                            />
                          ) : (
                            <div className="flex h-20 w-15 shrink-0 items-center justify-center rounded-lg bg-[#1c212b] text-lg font-extrabold text-white/75">
                              {record.work.title.slice(0, 1)}
                            </div>
                          )}
                          <div className="min-w-0">
                            <h2
                              onClick={() => setView({ type: 'detail', workId: record.work.id })}
                              className="cursor-pointer truncate text-base font-extrabold text-[#1c212b] group-hover:text-[#d94e3b]"
                            >
                              {record.work.title}
                            </h2>
                            {record.work.developer && (
                              <p className="mt-0.5 truncate text-xs text-[#5b6475]">
                                {record.work.developer}
                                {record.work.released ? ` · ${record.work.released}` : ''}
                              </p>
                            )}
                            <div className="mt-2 flex flex-wrap gap-1.5 text-[11px]">
                              <span className="rounded bg-[#f6f4ef] px-2 py-0.5 font-medium text-[#5b6475]">
                                {record.work.flags.gameplay === 'core'
                                  ? '核心玩法'
                                  : record.work.flags.gameplay === 'aux'
                                    ? '辅助玩法'
                                    : '纯阅读'}
                              </span>
                              <span className="rounded bg-[#f6f4ef] px-2 py-0.5 font-medium text-[#5b6475]">
                                {record.work.flags.adult ? 'R18' : '全年龄'}
                              </span>
                              <span className="rounded bg-[#f6f4ef] px-2 py-0.5 font-medium text-[#5b6475] tabular-nums">
                                {calc.totalScoredItems}/{calc.totalActiveItems} 项
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Score Badge */}
                        <div className="shrink-0 text-right">
                          <div className="flex items-baseline justify-end gap-1">
                            <span
                              className="text-3xl font-black leading-none tabular-nums"
                              style={{ color: calc.tier?.color ?? '#1c212b' }}
                            >
                              {calc.finalScore !== null ? calc.finalScore.toFixed(1) : '--'}
                            </span>
                            {calc.score100 !== null && (
                              <span className="font-mono text-[11px] font-bold text-[#8b92a1] tabular-nums">
                                ({calc.score100})
                              </span>
                            )}
                          </div>
                          {calc.tier && (
                            <span
                              className="mt-1 inline-block rounded-full px-2 py-0.5 text-[10px] font-bold text-white"
                              style={{ backgroundColor: calc.tier.color }}
                            >
                              {calc.tier.rank} · {calc.tier.label}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Mini Category Bar Strip (6 Core Categories A-F) */}
                      <div className="mt-4 grid grid-cols-6 gap-1.5">
                        {calc.categories
                          .filter((c) => c.applicable)
                          .slice(0, 6)
                          .map((cat) => (
                            <div
                              key={cat.id}
                              className="rounded-lg bg-[#faf8f4] px-1 py-1.5 text-center"
                            >
                              <div className="text-[10px] text-[#737c8c]">{cat.shortLabel}</div>
                              <div className="mt-0.5 font-mono text-xs font-bold text-[#1c212b] tabular-nums">
                                {cat.score !== null ? cat.score.toFixed(1) : '--'}
                              </div>
                            </div>
                          ))}
                      </div>

                      {record.rating.overallComment.trim() && (
                        <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-[#5b6475]">
                          {record.rating.overallComment.trim()}
                        </p>
                      )}
                    </div>

                    {/* Footer Actions */}
                    <div className="mt-4 flex items-center justify-between border-t border-[#f2efe8] pt-3">
                      <span className="text-[11px] text-[#8b92a1] tabular-nums">
                        更新于 {record.rating.updatedAt.slice(0, 10)}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setView({ type: 'detail', workId: record.work.id })}
                          className="rounded-lg border border-[#e3dfd6] px-2.5 py-1 text-xs font-semibold text-[#1c212b] transition hover:border-[#1c212b]"
                        >
                          雷达图与分享
                        </button>
                        <button
                          type="button"
                          onClick={() => setView({ type: 'rate', workId: record.work.id })}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#1c212b] px-2.5 py-1 text-xs font-semibold text-white transition hover:bg-[#d94e3b]"
                        >
                          <Edit3 className="h-3 w-3" />
                          评分
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteRecord(record.work.id, record.work.title)}
                          className="rounded-lg p-1.5 text-[#8b92a1] transition hover:bg-red-50 hover:text-red-600"
                          title="删除"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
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
              showToast('已将该分享评分保存到你的本地评分库');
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
              showToast('已复用作品信息与事实开关，开始你的打分！');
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
        <div className="fixed right-4 bottom-5 z-50 max-w-md rounded-xl bg-[#1c212b] px-4 py-3 text-xs font-semibold text-white shadow-xl">
          {toast}
        </div>
      )}
    </div>
  );
};

export default App;
