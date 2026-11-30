import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  Database,
  ExternalLink,
  Loader2,
  PenLine,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { DEFAULT_WORK_FLAGS } from '../engine/scoring';
import { searchBangumi } from '../services/bangumi';
import {
  buildErogameScapeSearchUrl,
  buildErogameScapeUrl,
  searchErogameScape,
} from '../services/erogamescape';
import { searchVndb, type SearchCandidate } from '../services/vndb';
import type { DataSourceType, WorkFlags, WorkMeta } from '../types/rating';
import { FlagEditor } from './FlagEditor';

interface WorkSetupModalProps {
  initialWork?: WorkMeta;
  onClose: () => void;
  onConfirm: (work: WorkMeta) => void;
}

type SearchSourceTab = 'vndb' | 'bangumi' | 'erogamescape';

export const WorkSetupModal: React.FC<WorkSetupModalProps> = ({
  initialWork,
  onClose,
  onConfirm,
}) => {
  const isEditing = Boolean(initialWork);
  const [step, setStep] = useState<'search' | 'configure'>(isEditing ? 'configure' : 'search');
  const [sourceTab, setSourceTab] = useState<SearchSourceTab>('vndb');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [results, setResults] = useState<SearchCandidate[]>([]);

  // Form fields for configure step
  const [title, setTitle] = useState(initialWork?.title ?? '');
  const [originalTitle, setOriginalTitle] = useState(initialWork?.originalTitle ?? '');
  const [developer, setDeveloper] = useState(initialWork?.developer ?? '');
  const [released, setReleased] = useState(initialWork?.released ?? '');
  const [coverUrl, setCoverUrl] = useState(initialWork?.coverUrl ?? '');
  const [summary, setSummary] = useState(initialWork?.summary ?? '');
  const [source, setSource] = useState<DataSourceType>(initialWork?.source ?? 'manual');
  const [vndbId, setVndbId] = useState(initialWork?.externalIds.vndbId ?? '');
  const [bangumiId, setBangumiId] = useState(
    initialWork?.externalIds.bangumiId ? String(initialWork.externalIds.bangumiId) : ''
  );
  const [erogamescapeId, setErogamescapeId] = useState(
    initialWork?.externalIds.erogamescapeId ? String(initialWork.externalIds.erogamescapeId) : ''
  );
  const [egsMedian, setEgsMedian] = useState(
    initialWork?.externalScores?.erogamescapeMedian
      ? String(initialWork.externalScores.erogamescapeMedian)
      : ''
  );
  const [externalScores, setExternalScores] = useState(initialWork?.externalScores);
  const [aliases, setAliases] = useState<string[]>(initialWork?.aliases ?? []);
  const [flags, setFlags] = useState<WorkFlags>(initialWork?.flags ?? { ...DEFAULT_WORK_FLAGS });
  const [flagHints, setFlagHints] = useState<Partial<Record<keyof WorkFlags, string>> | undefined>(
    initialWork?.flagHints
  );

  const handleSearch = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;

    setLoading(true);
    setError(null);
    setNotice(null);
    setResults([]);

    try {
      if (sourceTab === 'vndb') {
        const list = await searchVndb(trimmed);
        setResults(list);
        if (list.length === 0) setNotice('VNDB 未找到匹配作品，可尝试日文/英文原名或切换 Bangumi 搜索。');
      } else if (sourceTab === 'bangumi') {
        const list = await searchBangumi(trimmed);
        setResults(list);
        if (list.length === 0) setNotice('Bangumi 未找到匹配游戏条目，可尝试切换 VNDB 或手动建档。');
      } else {
        const res = await searchErogameScape(trimmed);
        setResults(res.candidates);
        if (res.notice) setNotice(res.notice);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : '检索请求失败，请检查网络或切换数据源');
    } finally {
      setLoading(false);
    }
  };

  const applyCandidate = (item: SearchCandidate) => {
    setTitle(item.title);
    setOriginalTitle(item.originalTitle ?? '');
    setDeveloper(item.developer ?? '');
    setReleased(item.released ?? '');
    setCoverUrl(item.coverUrl ?? '');
    setSummary(item.summary ?? '');
    setSource(item.source);
    setVndbId(item.externalIds.vndbId ?? '');
    setBangumiId(item.externalIds.bangumiId ? String(item.externalIds.bangumiId) : '');
    setErogamescapeId(
      item.externalIds.erogamescapeId ? String(item.externalIds.erogamescapeId) : ''
    );
    setEgsMedian(
      item.externalScores?.erogamescapeMedian
        ? String(item.externalScores.erogamescapeMedian)
        : ''
    );
    setExternalScores(item.externalScores);
    setAliases(item.aliases);
    setFlags(item.suggestedFlags ?? { ...DEFAULT_WORK_FLAGS });
    setFlagHints(item.flagHints);
    setStep('configure');
  };

  const handleConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    const now = new Date().toISOString();
    const parsedBgmId = bangumiId.trim() ? Number(bangumiId.trim()) : undefined;
    const parsedEgsId = erogamescapeId.trim() ? Number(erogamescapeId.trim()) : undefined;
    const parsedEgsMedian = egsMedian.trim() ? Number(egsMedian.trim()) : undefined;

    const work: WorkMeta = {
      id: initialWork?.id ?? `work-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      title: title.trim(),
      originalTitle: originalTitle.trim() || undefined,
      aliases,
      developer: developer.trim() || undefined,
      released: released.trim() || undefined,
      coverUrl: coverUrl.trim() || undefined,
      summary: summary.trim() || undefined,
      source,
      externalIds: {
        vndbId: vndbId.trim() || undefined,
        bangumiId: Number.isFinite(parsedBgmId) ? parsedBgmId : undefined,
        erogamescapeId: Number.isFinite(parsedEgsId) ? parsedEgsId : undefined,
      },
      externalScores: {
        ...externalScores,
        erogamescapeMedian:
          Number.isFinite(parsedEgsMedian) && (parsedEgsMedian ?? 0) > 0
            ? parsedEgsMedian
            : externalScores?.erogamescapeMedian,
      },
      flags,
      flagHints,
      createdAt: initialWork?.createdAt ?? now,
      updatedAt: now,
    };

    onConfirm(work);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1c212b]/55 p-3 backdrop-blur-[2px] sm:p-6">
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[#e3dfd6] bg-[#f6f4ef] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#e3dfd6] bg-white px-5 py-4">
          <div className="flex items-center gap-2.5">
            {step === 'configure' && !isEditing && (
              <button
                type="button"
                onClick={() => setStep('search')}
                className="rounded-lg p-1.5 text-[#5b6475] transition hover:bg-[#efece5] hover:text-[#1c212b]"
                title="返回搜索"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
            )}
            <div>
              <h2 className="text-base font-bold text-[#1c212b]">
                {isEditing
                  ? '编辑作品信息与事实开关'
                  : step === 'search'
                    ? '新建评分 · 检索或建档作品'
                    : '确认作品信息与事实开关'}
              </h2>
              <p className="text-xs text-[#5b6475]">
                {step === 'search'
                  ? '直连 VNDB / Bangumi 检索，或通过批评空间链接与手动表单快速建档'
                  : '确认客观事实开关后，系统将自动生成专属动态评分表'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#5b6475] transition hover:bg-[#efece5] hover:text-[#1c212b]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {step === 'search' ? (
            <div className="space-y-4">
              {/* Source Tabs */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex rounded-xl border border-[#e3dfd6] bg-white p-1">
                  {(
                    [
                      { id: 'vndb', label: 'VNDB（推荐·智能预填开关）' },
                      { id: 'bangumi', label: 'Bangumi（中文检索）' },
                      { id: 'erogamescape', label: '批评空间（链接/代理）' },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => {
                        setSourceTab(tab.id);
                        setError(null);
                        setNotice(null);
                        setResults([]);
                      }}
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                        sourceTab === tab.id
                          ? 'bg-[#1c212b] text-white'
                          : 'text-[#5b6475] hover:text-[#1c212b]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setSource('manual');
                    setStep('configure');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#d4cfc3] bg-white px-3 py-1.5 text-xs font-semibold text-[#1c212b] transition hover:border-[#1c212b]"
                >
                  <PenLine className="h-3.5 w-3.5" />
                  跳过搜索，直接手动建档
                </button>
              </div>

              {/* Search Bar */}
              <form onSubmit={handleSearch} className="flex gap-2">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#8b92a1]" />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={
                      sourceTab === 'vndb'
                        ? '输入中/日/英文名，或粘贴 VNDB ID / 链接（如 v7771、白色相簿2）'
                        : sourceTab === 'bangumi'
                          ? '输入中文作品名，或粘贴 bgm.tv/subject/... 链接'
                          : '粘贴批评空间链接（game.php?game=15106）或输入关键词'
                    }
                    className="w-full rounded-xl border border-[#d8d3c8] bg-white py-2.5 pr-4 pl-10 text-sm text-[#1c212b] outline-none transition focus:border-[#1c212b]"
                    autoFocus
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading || !query.trim()}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#d94e3b] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#c2402e] disabled:opacity-50"
                >
                  {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
                  检索
                </button>
              </form>

              {error && (
                <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {notice && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#d8dfef] bg-[#eef2fa] px-3.5 py-2.5 text-xs text-[#334680]">
                  <span>{notice}</span>
                  {sourceTab === 'erogamescape' && query.trim() && (
                    <a
                      href={buildErogameScapeSearchUrl(query.trim())}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-semibold underline"
                    >
                      去批评空间站内搜索
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              )}

              {/* Search Results */}
              {results.length > 0 && (
                <div className="space-y-2.5">
                  {results.map((item) => (
                    <div
                      key={item.key}
                      className="flex flex-col gap-3 rounded-xl border border-[#e3dfd6] bg-white p-3.5 transition hover:border-[#1c212b] sm:flex-row sm:items-center"
                    >
                      {item.coverUrl ? (
                        <img
                          src={item.coverUrl}
                          alt={item.title}
                          className="h-24 w-18 shrink-0 rounded-lg border border-[#efece5] object-cover"
                          loading="lazy"
                        />
                      ) : (
                        <div className="flex h-24 w-18 shrink-0 items-center justify-center rounded-lg bg-[#efece5] text-xs font-bold text-[#8b92a1]">
                          NO IMG
                        </div>
                      )}

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="truncate text-sm font-bold text-[#1c212b]">
                            {item.title}
                          </h3>
                          {item.externalScores?.vndbRating && (
                            <span className="rounded bg-[#eef2fa] px-1.5 py-0.5 text-[11px] font-semibold text-[#334680] tabular-nums">
                              VNDB {item.externalScores.vndbRating.toFixed(1)}
                            </span>
                          )}
                          {item.externalScores?.bangumiRating && (
                            <span className="rounded bg-[#fdebe8] px-1.5 py-0.5 text-[11px] font-semibold text-[#d94e3b] tabular-nums">
                              BGM {item.externalScores.bangumiRating.toFixed(1)}
                            </span>
                          )}
                          {item.externalIds.erogamescapeId && (
                            <span className="rounded bg-[#efece5] px-1.5 py-0.5 text-[11px] font-medium text-[#5b6475]">
                              已关联批评空间 #{item.externalIds.erogamescapeId}
                            </span>
                          )}
                        </div>
                        {item.originalTitle && (
                          <div className="mt-0.5 truncate text-xs text-[#5b6475]">
                            {item.originalTitle}
                          </div>
                        )}
                        <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-[#737c8c]">
                          {item.developer && <span>社团：{item.developer}</span>}
                          {item.released && <span>发售：{item.released}</span>}
                        </div>
                        {item.tags && item.tags.length > 0 && (
                          <div className="mt-1.5 flex flex-wrap gap-1">
                            {item.tags.slice(0, 5).map((tag) => (
                              <span
                                key={tag}
                                className="rounded bg-[#f6f4ef] px-1.5 py-0.5 text-[11px] text-[#5b6475]"
                              >
                                {tag}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => applyCandidate(item)}
                        className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#1c212b] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#d94e3b]"
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        选用此作品
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {!loading && results.length === 0 && !error && !notice && (
                <div className="rounded-2xl border border-dashed border-[#d8d3c8] bg-white/70 px-6 py-10 text-center">
                  <Database className="mx-auto h-8 w-8 text-[#a39d90]" />
                  <p className="mt-2.5 text-sm font-semibold text-[#1c212b]">
                    输入 Galgame 名称开始检索
                  </p>
                  <p className="mt-1 text-xs text-[#5b6475]">
                    VNDB 支持自动推断全年龄/玩法/多线等事实开关并关联批评空间外链；Bangumi 适合直接搜中文名。
                  </p>
                </div>
              )}
            </div>
          ) : (
            <form id="work-setup-form" onSubmit={handleConfirm} className="space-y-5">
              {/* Basic Metadata */}
              <div className="rounded-2xl border border-[#e3dfd6] bg-white p-4">
                <h3 className="mb-3 text-sm font-bold text-[#1c212b]">1. 作品基础信息</h3>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-semibold text-[#5b6475]">
                      作品名称 *
                    </label>
                    <input
                      type="text"
                      required
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="例如：白色相簿2 / 装甲恶鬼村正"
                      className="w-full rounded-lg border border-[#d8d3c8] px-3 py-2 text-sm outline-none focus:border-[#1c212b]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#5b6475]">
                      原名（日/英）
                    </label>
                    <input
                      type="text"
                      value={originalTitle}
                      onChange={(e) => setOriginalTitle(e.target.value)}
                      placeholder="可选"
                      className="w-full rounded-lg border border-[#d8d3c8] px-3 py-2 text-sm outline-none focus:border-[#1c212b]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#5b6475]">
                      开发商 / 社团
                    </label>
                    <input
                      type="text"
                      value={developer}
                      onChange={(e) => setDeveloper(e.target.value)}
                      placeholder="例如：Nitroplus / Key"
                      className="w-full rounded-lg border border-[#d8d3c8] px-3 py-2 text-sm outline-none focus:border-[#1c212b]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#5b6475]">
                      发售日期
                    </label>
                    <input
                      type="text"
                      value={released}
                      onChange={(e) => setReleased(e.target.value)}
                      placeholder="YYYY-MM-DD"
                      className="w-full rounded-lg border border-[#d8d3c8] px-3 py-2 text-sm outline-none focus:border-[#1c212b]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#5b6475]">
                      封面图 URL（可选）
                    </label>
                    <input
                      type="url"
                      value={coverUrl}
                      onChange={(e) => setCoverUrl(e.target.value)}
                      placeholder="https://..."
                      className="w-full rounded-lg border border-[#d8d3c8] px-3 py-2 text-sm outline-none focus:border-[#1c212b]"
                    />
                  </div>
                </div>

                {/* External IDs */}
                <div className="mt-3 grid gap-3 border-t border-[#efece5] pt-3 sm:grid-cols-4">
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-[#5b6475]">
                      VNDB ID
                    </label>
                    <input
                      type="text"
                      value={vndbId}
                      onChange={(e) => setVndbId(e.target.value)}
                      placeholder="如 v7771"
                      className="w-full rounded-lg border border-[#d8d3c8] px-2.5 py-1.5 text-xs outline-none focus:border-[#1c212b]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-[#5b6475]">
                      Bangumi ID
                    </label>
                    <input
                      type="text"
                      value={bangumiId}
                      onChange={(e) => setBangumiId(e.target.value)}
                      placeholder="如 22290"
                      className="w-full rounded-lg border border-[#d8d3c8] px-2.5 py-1.5 text-xs outline-none focus:border-[#1c212b]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 flex items-center justify-between text-[11px] font-semibold text-[#5b6475]">
                      <span>批评空间 ID</span>
                      {erogamescapeId && /^\d+$/.test(erogamescapeId) && (
                        <a
                          href={buildErogameScapeUrl(Number(erogamescapeId))}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[#334680] hover:underline"
                        >
                          查看
                        </a>
                      )}
                    </label>
                    <input
                      type="text"
                      value={erogamescapeId}
                      onChange={(e) => setErogamescapeId(e.target.value)}
                      placeholder="如 15106"
                      className="w-full rounded-lg border border-[#d8d3c8] px-2.5 py-1.5 text-xs outline-none focus:border-[#1c212b]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-[#5b6475]">
                      批评空间中央值（选填）
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={egsMedian}
                      onChange={(e) => setEgsMedian(e.target.value)}
                      placeholder="0–100"
                      className="w-full rounded-lg border border-[#d8d3c8] px-2.5 py-1.5 text-xs outline-none focus:border-[#1c212b]"
                    />
                  </div>
                </div>
              </div>

              {/* Fact Flags */}
              <div className="rounded-2xl border border-[#e3dfd6] bg-white p-4">
                <h3 className="mb-3 text-sm font-bold text-[#1c212b]">2. 作品级事实开关</h3>
                <FlagEditor flags={flags} hints={flagHints} onChange={setFlags} />
              </div>
            </form>
          )}
        </div>

        {/* Footer */}
        {step === 'configure' && (
          <div className="flex items-center justify-end gap-2.5 border-t border-[#e3dfd6] bg-white px-5 py-3.5">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-[#d8d3c8] px-4 py-2 text-sm font-semibold text-[#5b6475] transition hover:bg-[#f6f4ef]"
            >
              取消
            </button>
            <button
              type="submit"
              form="work-setup-form"
              disabled={!title.trim()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#d94e3b] px-5 py-2 text-sm font-semibold text-white transition hover:bg-[#c2402e] disabled:opacity-50"
            >
              <Check className="h-4 w-4" />
              {isEditing ? '保存并按新开关重算' : '生成评分表并开始打分'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
