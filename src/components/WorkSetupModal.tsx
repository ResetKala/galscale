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

  const [title, setTitle] = useState(initialWork?.title ?? '');
  const [originalTitle, setOriginalTitle] = useState(initialWork?.originalTitle ?? '');
  const [localizedTitles, setLocalizedTitles] = useState(initialWork?.localizedTitles);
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
        if (list.length === 0)
          setNotice('VNDB 未找到匹配条目，可尝试日文/英文原名或切换 Bangumi 搜索。');
      } else if (sourceTab === 'bangumi') {
        const list = await searchBangumi(trimmed);
        setResults(list);
        if (list.length === 0) setNotice('Bangumi 未找到匹配条目，可尝试切换 VNDB 或手动建档。');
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
    setLocalizedTitles(item.localizedTitles);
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
      localizedTitles,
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#192236]/60 p-3 backdrop-blur-[2px] sm:p-6">
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-[6px] border border-[#111827] bg-[#f3f5f8] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#111827] bg-[#192236] px-5 py-3.5 text-white">
          <div className="flex items-center gap-2.5">
            {step === 'configure' && !isEditing && (
              <button
                type="button"
                onClick={() => setStep('search')}
                className="rounded p-1 text-white/70 transition hover:bg-white/10 hover:text-white"
                title="返回检索"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
            )}
            <div>
              <h2 className="text-sm font-bold">
                {isEditing
                  ? '编辑作品资料与事实开关'
                  : step === 'search'
                    ? '录入作品 · 检索数据库或手动建档'
                    : '确认作品资料与事实开关'}
              </h2>
              <p className="text-[11px] text-white/65">
                {step === 'search'
                  ? '直连 VNDB / Bangumi 检索条目，支持批评空间链接解析与手动录入'
                  : '确认作品客观属性开关后，自动生成对应的 GalScale 评测表'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-white/70 transition hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5">
          {step === 'search' ? (
            <div className="space-y-3.5">
              {/* Source Tabs */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex rounded border border-[#dfe4ec] bg-white p-0.5">
                  {(
                    [
                      { id: 'vndb', label: 'VNDB（智能预填开关）' },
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
                      className={`rounded-[3px] px-3 py-1 text-xs font-semibold transition ${
                        sourceTab === tab.id
                          ? 'bg-[#192236] text-white'
                          : 'text-[#536078] hover:text-[#1c2434]'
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
                  className="inline-flex items-center gap-1.5 rounded border border-[#c8d1df] bg-white px-3 py-1.5 text-xs font-semibold text-[#1c2434] transition hover:border-[#192236]"
                >
                  <PenLine className="h-3.5 w-3.5" />
                  跳过搜索，手动录入
                </button>
              </div>

              {/* Search Bar */}
              <form onSubmit={handleSearch} className="flex gap-2">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#8490a6]" />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={
                      sourceTab === 'vndb'
                        ? '输入中/日/英文名，或粘贴 VNDB ID / 链接（如 v7771）'
                        : sourceTab === 'bangumi'
                          ? '输入中文名，或粘贴 bgm.tv/subject/... 链接'
                          : '粘贴批评空间链接（game.php?game=15106）或输入关键词'
                    }
                    className="w-full rounded border border-[#c8d1df] bg-white py-2 pr-3 pl-9 text-xs text-[#1c2434] outline-none transition focus:border-[#192236]"
                    autoFocus
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading || !query.trim()}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded bg-[#e04868] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#c43252] disabled:opacity-50"
                >
                  {loading ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Search className="h-3.5 w-3.5" />
                  )}
                  检索
                </button>
              </form>

              {error && (
                <div className="flex items-start gap-2 rounded border border-[#f2cbd4] bg-[#fdf0f3] px-3 py-2 text-xs text-[#c82348]">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {notice && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-[#cbd9ee] bg-[#eef3fa] px-3 py-2 text-xs text-[#2f66b0]">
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
                <div className="space-y-2">
                  {results.map((item) => (
                    <div
                      key={item.key}
                      className="acg-panel flex flex-col gap-3 p-3 transition hover:border-[#192236] sm:flex-row sm:items-center"
                    >
                      {item.coverUrl ? (
                        <img
                          src={item.coverUrl}
                          alt={item.title}
                          className="h-22 w-16 shrink-0 rounded-[4px] border border-[#dfe4ec] object-cover"
                          loading="lazy"
                        />
                      ) : (
                        <div className="flex h-22 w-16 shrink-0 items-center justify-center rounded-[4px] bg-[#192236] font-score text-[10px] font-bold text-white/60">
                          NO IMG
                        </div>
                      )}

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <h3 className="truncate text-sm font-bold text-[#1c2434]">{item.title}</h3>
                          {item.externalScores?.vndbRating && (
                            <span className="rounded bg-[#eef3fa] px-1.5 py-0.5 font-score text-[10px] font-bold text-[#2f66b0]">
                              VNDB {item.externalScores.vndbRating.toFixed(1)}
                            </span>
                          )}
                          {item.externalScores?.bangumiRating && (
                            <span className="rounded bg-[#fdf0f3] px-1.5 py-0.5 font-score text-[10px] font-bold text-[#e04868]">
                              BGM {item.externalScores.bangumiRating.toFixed(1)}
                            </span>
                          )}
                          {item.externalIds.erogamescapeId && (
                            <span className="rounded border border-[#dfe4ec] bg-[#f8f9fc] px-1.5 py-0.5 font-score text-[10px] text-[#536078]">
                              ES #{item.externalIds.erogamescapeId}
                            </span>
                          )}
                        </div>
                        {item.originalTitle && (
                          <div className="mt-0.5 truncate text-[11px] text-[#536078]">
                            {item.originalTitle}
                          </div>
                        )}
                        <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-[#8490a6]">
                          {item.developer && <span>社团：{item.developer}</span>}
                          {item.released && <span>发售：{item.released}</span>}
                        </div>
                        {item.tags && item.tags.length > 0 && (
                          <div className="mt-1.5 flex flex-wrap gap-1">
                            {item.tags.slice(0, 5).map((tag) => (
                              <span
                                key={tag}
                                className="rounded-[3px] border border-[#edf0f5] bg-[#f8f9fc] px-1.5 py-0.5 text-[10px] text-[#536078]"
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
                        className="inline-flex shrink-0 items-center justify-center gap-1 rounded bg-[#192236] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#e04868]"
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        选用此条目
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {!loading && results.length === 0 && !error && !notice && (
                <div className="acg-panel border-dashed px-6 py-10 text-center">
                  <Database className="mx-auto h-7 w-7 text-[#8490a6]" />
                  <p className="mt-2 text-xs font-bold text-[#1c2434]">
                    输入 Galgame 标题或条目 ID 开始检索
                  </p>
                  <p className="mt-1 text-[11px] text-[#536078]">
                    VNDB 支持自动推断全年龄/玩法/多线开关并关联批评空间 ID；Bangumi 适合中文名搜索。
                  </p>
                </div>
              )}
            </div>
          ) : (
            <form id="work-setup-form" onSubmit={handleConfirm} className="space-y-4">
              {/* Basic Metadata */}
              <div className="acg-panel p-4">
                <h3 className="mb-3 text-xs font-bold tracking-wider text-[#536078] uppercase">
                  1. 作品基础信息
                </h3>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-[11px] font-semibold text-[#536078]">
                      作品名称 *
                    </label>
                    <input
                      type="text"
                      required
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="例如：WHITE ALBUM2 / 装甲悪鬼村正"
                      className="w-full rounded border border-[#c8d1df] px-3 py-1.5 text-xs outline-none focus:border-[#192236]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-[#536078]">
                      原名 / 译名
                    </label>
                    <input
                      type="text"
                      value={originalTitle}
                      onChange={(e) => setOriginalTitle(e.target.value)}
                      placeholder="可选"
                      className="w-full rounded border border-[#c8d1df] px-3 py-1.5 text-xs outline-none focus:border-[#192236]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-[#536078]">
                      社团 / 品牌
                    </label>
                    <input
                      type="text"
                      value={developer}
                      onChange={(e) => setDeveloper(e.target.value)}
                      placeholder="例如：Nitroplus / Key"
                      className="w-full rounded border border-[#c8d1df] px-3 py-1.5 text-xs outline-none focus:border-[#192236]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-[#536078]">
                      发售日
                    </label>
                    <input
                      type="text"
                      value={released}
                      onChange={(e) => setReleased(e.target.value)}
                      placeholder="YYYY-MM-DD"
                      className="w-full rounded border border-[#c8d1df] px-3 py-1.5 text-xs outline-none focus:border-[#192236]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-[#536078]">
                      封面 URL（可选）
                    </label>
                    <input
                      type="url"
                      value={coverUrl}
                      onChange={(e) => setCoverUrl(e.target.value)}
                      placeholder="https://..."
                      className="w-full rounded border border-[#c8d1df] px-3 py-1.5 text-xs outline-none focus:border-[#192236]"
                    />
                  </div>
                </div>

                {/* External IDs */}
                <div className="mt-3 grid gap-2.5 border-t border-[#edf0f5] pt-3 sm:grid-cols-4">
                  <div>
                    <label className="mb-1 block text-[10.5px] font-semibold text-[#536078]">
                      VNDB ID
                    </label>
                    <input
                      type="text"
                      value={vndbId}
                      onChange={(e) => setVndbId(e.target.value)}
                      placeholder="v7771"
                      className="w-full rounded border border-[#c8d1df] px-2 py-1 font-score text-xs outline-none focus:border-[#192236]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[10.5px] font-semibold text-[#536078]">
                      Bangumi ID
                    </label>
                    <input
                      type="text"
                      value={bangumiId}
                      onChange={(e) => setBangumiId(e.target.value)}
                      placeholder="22290"
                      className="w-full rounded border border-[#c8d1df] px-2 py-1 font-score text-xs outline-none focus:border-[#192236]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 flex items-center justify-between text-[10.5px] font-semibold text-[#536078]">
                      <span>批评空间 ID</span>
                      {erogamescapeId && /^\d+$/.test(erogamescapeId) && (
                        <a
                          href={buildErogameScapeUrl(Number(erogamescapeId))}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[#2f66b0] hover:underline"
                        >
                          查看
                        </a>
                      )}
                    </label>
                    <input
                      type="text"
                      value={erogamescapeId}
                      onChange={(e) => setErogamescapeId(e.target.value)}
                      placeholder="15106"
                      className="w-full rounded border border-[#c8d1df] px-2 py-1 font-score text-xs outline-none focus:border-[#192236]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[10.5px] font-semibold text-[#536078]">
                      批评空间中央值
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={egsMedian}
                      onChange={(e) => setEgsMedian(e.target.value)}
                      placeholder="0–100"
                      className="w-full rounded border border-[#c8d1df] px-2 py-1 font-score text-xs outline-none focus:border-[#192236]"
                    />
                  </div>
                </div>
              </div>

              {/* Fact Flags */}
              <div className="acg-panel p-4">
                <h3 className="mb-3 text-xs font-bold tracking-wider text-[#536078] uppercase">
                  2. 作品事实开关
                </h3>
                <FlagEditor flags={flags} hints={flagHints} onChange={setFlags} />
              </div>
            </form>
          )}
        </div>

        {/* Footer */}
        {step === 'configure' && (
          <div className="flex items-center justify-end gap-2 border-t border-[#dfe4ec] bg-white px-5 py-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded border border-[#dfe4ec] px-3.5 py-1.5 text-xs font-semibold text-[#536078] transition hover:border-[#192236]"
            >
              取消
            </button>
            <button
              type="submit"
              form="work-setup-form"
              disabled={!title.trim()}
              className="inline-flex items-center gap-1.5 rounded bg-[#e04868] px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-[#c43252] disabled:opacity-50"
            >
              <Check className="h-3.5 w-3.5" />
              {isEditing ? '保存并重算' : '生成评测表'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
