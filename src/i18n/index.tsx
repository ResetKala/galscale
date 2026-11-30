import React, { createContext, useContext, useEffect, useState } from 'react';
import { ACTIVE_TEMPLATE } from '../engine/scoring';
import type { CompletionLevel, RubricGrade, WorkMeta } from '../types/rating';

export type Locale = 'zh' | 'ja' | 'en';

const LOCALE_STORAGE_KEY = 'galscale:lang';

const PAGE_TITLES: Record<Locale, string> = {
  zh: 'GalScale | Galgame 评测资料库',
  ja: 'GalScale | 美少女ゲーム評価データベース',
  en: 'GalScale | Visual Novel Rating Scale',
};

const HTML_LANG: Record<Locale, string> = {
  zh: 'zh-CN',
  ja: 'ja',
  en: 'en',
};

const CATEGORY_LABELS: Record<string, Record<Locale, { label: string; short: string }>> = {
  A: {
    zh: { label: '剧本与叙事', short: '剧本' },
    ja: { label: 'シナリオ', short: 'シナリオ' },
    en: { label: 'Scenario & Writing', short: 'Scenario' },
  },
  B: {
    zh: { label: '角色与关系', short: '角色' },
    ja: { label: 'キャラクター', short: 'キャラ' },
    en: { label: 'Characters', short: 'Cast' },
  },
  C: {
    zh: { label: '作画与美术', short: '作画' },
    ja: { label: 'グラフィック', short: '作画' },
    en: { label: 'Visuals & Art', short: 'Art' },
  },
  D: {
    zh: { label: '音乐与配音', short: '音乐' },
    ja: { label: 'サウンド', short: '音楽' },
    en: { label: 'Music & Voice', short: 'Sound' },
  },
  E: {
    zh: { label: '演出与氛围', short: '演出' },
    ja: { label: '演出・雰囲気', short: '演出' },
    en: { label: 'Direction & Mood', short: 'Direction' },
  },
  F: {
    zh: { label: '系统与体验', short: '系统' },
    ja: { label: 'システム', short: 'システム' },
    en: { label: 'System & QoL', short: 'System' },
  },
  H: {
    zh: { label: '玩法系统', short: '玩法' },
    ja: { label: 'ゲーム性', short: 'ゲーム性' },
    en: { label: 'Gameplay', short: 'Gameplay' },
  },
  S: {
    zh: { label: '实用性 / H场景', short: 'H场景' },
    ja: { label: '実用性・Hシーン', short: 'Hシーン' },
    en: { label: 'Adult Scenes', short: 'H-Scenes' },
  },
};

const ITEM_LABELS: Record<string, Record<Locale, string>> = {
  A1: { zh: '构成与收束', ja: '構成・収束', en: 'Structure & Payoff' },
  A2: { zh: '文体与节奏', ja: '文体・テンポ', en: 'Prose & Pacing' },
  A3: { zh: '设定与逻辑', ja: '設定・論理性', en: 'Logic & Worldbuilding' },
  A4: { zh: '立意与余韵', ja: 'テーマ・余韻', en: 'Theme & Aftertaste' },
  B1: { zh: '主要角色塑造', ja: '主要キャラ造形', en: 'Main Cast Depth' },
  B2: { zh: '关系性与恋爱描写', ja: '関係性・恋愛描写', en: 'Chemistry & Romance' },
  B3: { zh: '配角与群像', ja: 'サブキャラ・群像', en: 'Supporting Cast' },
  B4: { zh: '路线均衡度', ja: 'ルート均衡性', en: 'Route Balance' },
  C1: { zh: '原画与立绘差分', ja: '原画・立ち絵差分', en: 'Sprites & Character Art' },
  C2: { zh: '事件 CG', ja: 'イベントCG', en: 'Event CGs' },
  C3: { zh: '背景与美术统一', ja: '背景・美術統一感', en: 'Backgrounds & Cohesion' },
  D1: { zh: 'BGM 品质与契合', ja: 'BGM・場面適合度', en: 'BGM & Fitting' },
  D2: { zh: '主题曲与插入歌', ja: '主題歌・挿入歌', en: 'OP / ED & Insert Songs' },
  D3: { zh: '配音演出（CV）', ja: 'ボイス演技 (CV)', en: 'Voice Acting (CV)' },
  E1: { zh: '演出调度与镜位', ja: '演出・カメラワーク', en: 'Visual Direction' },
  E2: { zh: '氛围与空气感', ja: '雰囲気・空気感', en: 'Atmosphere & Immersion' },
  F1: { zh: 'UI 与便捷功能', ja: 'UI・快適機能', en: 'UI & QoL Features' },
  F2: { zh: '流程与稳定性', ja: '進行・動作安定性', en: 'Flow & Stability' },
  F3: { zh: '鉴赏与额外内容', ja: '鑑賞・おまけ要素', en: 'Gallery & Extras' },
  H1: { zh: '核心循环与策略', ja: 'ゲームサイクル・戦略性', en: 'Core Loop & Strategy' },
  H2: { zh: '数值与难度曲线', ja: 'バランス・難易度曲線', en: 'Balance & Curve' },
  H3: { zh: '玩法与叙事融合', ja: 'ゲーム性と物語の融合', en: 'Gameplay-Story Integration' },
  H4: { zh: '肝度与操作手感', ja: '周回負担・操作感', en: 'Grind & Controls' },
  S1: { zh: 'CG 实用度与差分', ja: 'CG実用度・差分', en: 'CG Appeal & Variations' },
  S2: { zh: '剧情契合度', ja: 'シナリオとの親和性', en: 'Story Integration' },
  S3: { zh: '文本・CV 与节奏', ja: 'テキスト・CV・テンポ', en: 'Writing, Voice & Pacing' },
};

const TIER_TEXT: Record<string, Record<Locale, { label: string; summary: string }>> = {
  '90+': {
    zh: { label: '神作', summary: '历史代表作水准，极少数殿堂级作品' },
    ja: { label: '神作', summary: '歴史的代表作クラス、極めて稀な殿堂入り作品' },
    en: { label: 'Masterpiece', summary: 'All-time landmark work' },
  },
  '85+': {
    zh: { label: '名作', summary: '年度级高完成度佳作，核心维度突出' },
    ja: { label: '名作', summary: '年度代表クラスの高い完成度を誇る傑作' },
    en: { label: 'Acclaimed', summary: 'Top-tier standout across key dimensions' },
  },
  '80+': {
    zh: { label: '佳作', summary: '素质过硬，值得专门抽出时间推完' },
    ja: { label: '佳作', summary: '質が高く、時間を取ってプレイする価値あり' },
    en: { label: 'Very Good', summary: 'Solidly crafted and highly recommended' },
  },
  '75+': {
    zh: { label: '良作', summary: '有明确看点，喜欢对应题材会推得很舒服' },
    ja: { label: '良作', summary: '明確な魅力があり、好みに合えば十分楽しめる' },
    en: { label: 'Good', summary: 'Clear highlights for fans of the genre' },
  },
  '70台': {
    zh: { label: '及格', summary: '标准商业平均线，能顺畅推完但亮点有限' },
    ja: { label: '並作', summary: '商業平均ライン、完走はできるが突出点は控えめ' },
    en: { label: 'Decent', summary: 'Standard commercial baseline' },
  },
  '60台': {
    zh: { label: '微妙', summary: '优缺点失衡或整体平淡，较挑电波与受众' },
    ja: { label: '微妙', summary: '長所と短所が偏る、あるいは人を選ぶ作風' },
    en: { label: 'Mixed', summary: 'Uneven or niche appeal' },
  },
  '50台': {
    zh: { label: '劣作', summary: '硬伤较多，游玩过程容易感到疲惫或出戏' },
    ja: { label: '凡・劣作', summary: '粗が目立ち、プレイ体験を損なう要素が多い' },
    en: { label: 'Weak', summary: 'Notable flaws hamper the experience' },
  },
  '<50': {
    zh: { label: '地雷', summary: '存在严重崩坏或恶性缺陷，不建议尝试' },
    ja: { label: '地雷', summary: '致命的な破綻や不具合があり非推奨' },
    en: { label: 'Poor', summary: 'Severe structural or technical flaws' },
  },
};

const RUBRIC_GRADE_LABELS: Record<RubricGrade, Record<Locale, { label: string; shortDesc: string }>> = {
  S: {
    zh: { label: '杰出', shortDesc: '代表作级' },
    ja: { label: '傑出', shortDesc: '代表作クラス' },
    en: { label: 'Peak', shortDesc: 'Genre-defining' },
  },
  A: {
    zh: { label: '优秀', shortDesc: '核心强项' },
    ja: { label: '優秀', shortDesc: '明確な強み' },
    en: { label: 'Great', shortDesc: 'Strong standout' },
  },
  B: {
    zh: { label: '良好', shortDesc: '良作水准' },
    ja: { label: '良好', shortDesc: '良作水準' },
    en: { label: 'Good', shortDesc: 'Above average' },
  },
  C: {
    zh: { label: '普通', shortDesc: '商业平均' },
    ja: { label: '普通', shortDesc: '商業平均' },
    en: { label: 'Average', shortDesc: 'Commercial baseline' },
  },
  D: {
    zh: { label: '偏弱', shortDesc: '明显短板' },
    ja: { label: 'やや難', shortDesc: '明確な弱点' },
    en: { label: 'Weak', shortDesc: 'Noticeable drag' },
  },
  F: {
    zh: { label: '硬伤', shortDesc: '严重缺陷' },
    ja: { label: '致命的', shortDesc: '深刻な欠陥' },
    en: { label: 'Flawed', shortDesc: 'Serious issue' },
  },
};

const COMPLETION_LABELS: Record<CompletionLevel, Record<Locale, string>> = {
  all_routes: { zh: '全线通关', ja: '全ルート攻略', en: 'All Routes' },
  main_route: { zh: '主线通关', ja: 'メインルート完走', en: 'Main Route' },
  partial: { zh: '部分体验', ja: '一部プレイ', en: 'Partial' },
};

const CAP_LABELS: Record<string, Record<Locale, string>> = {
  bad_ending: { zh: '严重烂尾', ja: '終盤・結末の破綻', en: 'Broken Ending' },
  severe_tech_issues: { zh: '严重技术缺陷', ja: '重大な不具合・進行不能', en: 'Severe Tech Bugs' },
  excessive_filler: { zh: '明显注水拖沓', ja: '過度な水増し・冗長', en: 'Excessive Filler' },
  plagiarism_patchwork: { zh: '抄袭或套路缝合', ja: '露骨な模倣・つぎはぎ', en: 'Derivative / Patchwork' },
  gameplay_story_disconnect: {
    zh: '玩法与剧情严重割裂',
    ja: 'ゲーム性と物語の乖離',
    en: 'Gameplay-Story Disconnect',
  },
};

const TRANSLATIONS = {
  zh: {
    brandSubtitle: 'Galgame 固定权重评测库',
    navLibrary: '作品库',
    navCompare: '双作对比',
    navGuide: '评测基准',
    addWork: '录入作品',
    libraryTitle: 'Galgame 评测库',
    libraryStatsPrefix: '已收录',
    libraryStatsUnit: '部作品',
    libraryStatsRated: '已评',
    libraryStatsSuffix: '· 三站对齐标尺（批评空间 / Bangumi / VNDB）',
    importJson: '导入 JSON',
    exportJson: '导出备份',
    searchPlaceholder: '筛选作品名、原名、社团或别名...',
    statusAll: '全部状态',
    statusRated: '已评分',
    statusUnrated: '待评分',
    filterAll: '全部类型',
    filterNovel: '纯阅读',
    filterGameplay: '含玩法',
    sortPersonal: '按我的评分',
    sortExternal: '按三站热度参考',
    sortUpdated: '按最近更新',
    emptyLibraryTitle: '暂无匹配的作品记录',
    emptyLibraryHint: '点击右上角「录入作品」，可从 VNDB / Bangumi 检索或手动录入。',
    emptyLibraryCta: '录入第一部作品',
    pureNovel: '纯阅读',
    auxGameplay: '辅助玩法',
    coreGameplay: '核心玩法',
    adultTag: 'R18',
    allAgesTag: '全年龄',
    itemsSuffix: '项',
    unratedBadge: '待评分',
    ptsUnit: '分',
    detailBtn: '详情与卡片',
    rateBtn: '评分',
    startRateBtn: '开始评分',
    deleteTitle: '删除记录',
    backLibrary: '返回作品库',
    flagsBtn: '事实开关',
    expandRubrics: '展开全部判据',
    collapseRubrics: '收起判据表',
    viewDetailBtn: '查看评测页 / 导出',
    hoverPrompt: '悬停 S–F 预览判据，点击选定：',
    hoverEmptyHint: '将鼠标悬停在 S–F 上可查看该档位判据，点击即可计分',
    previewTag: '预览中',
    rubricToggle: '判据',
    noteToggleTitle: '添加单句附注',
    notePlaceholder: '附注：记录该项的具体理由或关键桥段...',
    weightLabel: '权重',
    lowCapPrefix: '低于 5.0 触发封顶 ≤',
    capSectionTitle: '硬伤封顶规则',
    capSectionDesc: '仅当作品存在以下明确问题时勾选；任一大项平均低于 5.0 也会自动封顶。',
    overallCommentLabel: '总评 / 短评（导出评分卡时显示）',
    overallCommentPlaceholder: '简述核心观感、亮点或劝退点...',
    clearScoresBtn: '清空分数',
    finishBtn: '完成并生成评测卡',
    liveSummaryTitle: '实时统计',
    ptsLabel: '分（百分换算）',
    benchmarkTitle: '同档社区参考线',
    capTriggeredLabel: '已触发封顶：',
    rawPrefix: '加权原始',
    exportPngBtn: '导出 PNG 评测卡',
    exportingBtn: '生成中...',
    copyShareBtn: '复制分享链接',
    copiedBtn: '链接已复制',
    compareBtn: '双作对比',
    editScoreBtn: '编辑评分',
    totalScoreLabel: '综合评价',
    esSameTier: '批评空间同档',
    bgmSameTier: 'Bangumi 同档',
    vndbSameTier: 'VNDB 同档',
    actualScorePrefix: '实测',
    medianPrefix: '中央值',
    flagsPrefix: '事实开关：',
    reviewCommentHeading: '总评',
    radarHeading: '多维评价雷达图',
    personalWeightTitle: '个人视角权重试算',
    personalWeightDesc: '试算自定义偏好权重，不影响标准分',
    personalExpand: '调整权重',
    personalCollapse: '收起',
    personalResultLabel: '个人视角得分',
    standardScorePrefix: '标准分',
    resetWeightsTitle: '恢复标准权重',
    sharedBannerTitle: '来自 URL 分享的评测视图',
    sharedBannerDesc: '数据由链接离线解码，未上传至任何服务器。可直接收录或复用作品开关自己评分。',
    saveToLibBtn: '保存到作品库',
    rateSameBtn: '我来给这部作品评分',
    compareNeedTwoTitle: '至少需要 2 部已评分作品',
    compareNeedTwoDesc: '目前仅有 {count} 部作品完成评分。为任意两部作品打分后，即可在此叠加雷达图并逐项对比。',
    compareWorkA: '作品 A（绯红）',
    compareWorkB: '作品 B（钴蓝）',
    compareTableTitle: '各部门分数对比',
    compareColDim: '维度',
    compareColDelta: '差值 (A - B)',
    compareOff: '未开启',
    radarPassLine: '平均线',
    radarMinAxes: '至少需要 3 个有效维度才可绘制雷达图',
  },
  ja: {
    brandSubtitle: '美少女ゲーム評価データベース',
    navLibrary: '作品一覧',
    navCompare: '作品比較',
    navGuide: '評価基準',
    addWork: '作品登録',
    libraryTitle: '作品評価ライブラリ',
    libraryStatsPrefix: '登録数',
    libraryStatsUnit: '作品',
    libraryStatsRated: '評価済',
    libraryStatsSuffix: '・批評空間 / Bangumi / VNDB 基準対応',
    importJson: 'JSON 読込',
    exportJson: 'バックアップ',
    searchPlaceholder: 'タイトル、原題、ブランド名で絞り込み...',
    statusAll: 'すべて',
    statusRated: '評価済',
    statusUnrated: '未評価',
    filterAll: '全タイプ',
    filterNovel: '純粋ノベル',
    filterGameplay: 'ゲーム性あり',
    sortPersonal: '個人評価順',
    sortExternal: '外部指標順',
    sortUpdated: '更新日時順',
    emptyLibraryTitle: '該当する作品がありません',
    emptyLibraryHint: '右上の「作品登録」から VNDB / Bangumi 検索または手動登録が可能です。',
    emptyLibraryCta: '最初の作品を登録',
    pureNovel: '純ノベル',
    auxGameplay: '補助要素',
    coreGameplay: 'ゲーム主軸',
    adultTag: '18禁',
    allAgesTag: '全年齢',
    itemsSuffix: '項目',
    unratedBadge: '未評価',
    ptsUnit: '点',
    detailBtn: '詳細・カード',
    rateBtn: '評価',
    startRateBtn: '評価する',
    deleteTitle: '削除',
    backLibrary: '一覧へ戻る',
    flagsBtn: '事実フラグ',
    expandRubrics: '判定基準を全展開',
    collapseRubrics: '判定表を閉じる',
    viewDetailBtn: '詳細・書き出し',
    hoverPrompt: 'S–F にカーソルを合わせて基準を確認、クリックで確定：',
    hoverEmptyHint: 'S–F にカーソルを合わせると各段階の基準が表示されます',
    previewTag: 'プレビュー',
    rubricToggle: '基準',
    noteToggleTitle: '一言メモを追加',
    notePlaceholder: 'メモ：評価理由や印象に残った場面など...',
    weightLabel: '重み',
    lowCapPrefix: '5.0未満のため上限規制 ≤',
    capSectionTitle: '上限規制ルール（減点キャップ）',
    capSectionDesc: '明確な問題がある場合のみチェック。いずれかの部門平均が 5.0 未満でも自動適用されます。',
    overallCommentLabel: '総評（PNG カードに出力されます）',
    overallCommentPlaceholder: '全体的な感想や良かった点・気になった点を記入...',
    clearScoresBtn: 'スコアをリセット',
    finishBtn: '完了して評価カードを見る',
    liveSummaryTitle: 'リアルタイム集計',
    ptsLabel: '点（100点換算）',
    benchmarkTitle: '同水準のコミュニティ目安',
    capTriggeredLabel: '上限適用中：',
    rawPrefix: '素点',
    exportPngBtn: 'PNG カード出力',
    exportingBtn: '生成中...',
    copyShareBtn: '共有リンクをコピー',
    copiedBtn: 'コピー完了',
    compareBtn: '比較する',
    editScoreBtn: '評価を編集',
    totalScoreLabel: '総合評価',
    esSameTier: '批評空間 目安',
    bgmSameTier: 'Bangumi 目安',
    vndbSameTier: 'VNDB 目安',
    actualScorePrefix: '実績',
    medianPrefix: '中央値',
    flagsPrefix: '作品属性：',
    reviewCommentHeading: '総評',
    radarHeading: '部門別レーダーチャート',
    personalWeightTitle: '個人ウェイト試算',
    personalWeightDesc: '好みの重みで再計算（標準スコアには影響しません）',
    personalExpand: '重み調整',
    personalCollapse: '閉じる',
    personalResultLabel: '個人視点スコア',
    standardScorePrefix: '標準点',
    resetWeightsTitle: '標準ウェイトに戻す',
    sharedBannerTitle: '共有リンクから読み込んだ評価',
    sharedBannerDesc: 'URL からオフライン復元されました。サーバー送信はありません。',
    saveToLibBtn: 'ライブラリに保存',
    rateSameBtn: 'この作品を自分で評価',
    compareNeedTwoTitle: '評価済み作品が 2 件以上必要です',
    compareNeedTwoDesc: '現在 {count} 件が評価済みです。2 作品以上を評価するとレーダー比較が可能になります。',
    compareWorkA: '作品 A（緋色）',
    compareWorkB: '作品 B（紺碧）',
    compareTableTitle: '部門別スコア比較',
    compareColDim: '部門',
    compareColDelta: '差分 (A - B)',
    compareOff: '対象外',
    radarPassLine: '平均線',
    radarMinAxes: 'レーダー表示には 3 部門以上が必要です',
  },
  en: {
    brandSubtitle: 'Visual Novel Rating Scale',
    navLibrary: 'Library',
    navCompare: 'Compare',
    navGuide: 'Rubric Guide',
    addWork: 'Add Title',
    libraryTitle: 'Visual Novel Library',
    libraryStatsPrefix: 'Tracked:',
    libraryStatsUnit: 'titles',
    libraryStatsRated: 'Rated',
    libraryStatsSuffix: '· Calibrated to ErogameScape / Bangumi / VNDB',
    importJson: 'Import JSON',
    exportJson: 'Backup JSON',
    searchPlaceholder: 'Filter by title, developer, or alias...',
    statusAll: 'All Status',
    statusRated: 'Rated',
    statusUnrated: 'Unrated',
    filterAll: 'All Types',
    filterNovel: 'Pure VN',
    filterGameplay: 'With Gameplay',
    sortPersonal: 'Sort by My Score',
    sortExternal: 'Sort by Community Ref',
    sortUpdated: 'Sort by Updated',
    emptyLibraryTitle: 'No matching titles found',
    emptyLibraryHint: 'Click "Add Title" to search VNDB / Bangumi or enter a work manually.',
    emptyLibraryCta: 'Add First Title',
    pureNovel: 'Pure VN',
    auxGameplay: 'Aux Gameplay',
    coreGameplay: 'Core Gameplay',
    adultTag: 'R18',
    allAgesTag: 'All-Ages',
    itemsSuffix: 'items',
    unratedBadge: 'Unrated',
    ptsUnit: 'pts',
    detailBtn: 'Summary & Card',
    rateBtn: 'Rate',
    startRateBtn: 'Start Rating',
    deleteTitle: 'Delete',
    backLibrary: 'Back to Library',
    flagsBtn: 'Work Flags',
    expandRubrics: 'Expand All Rubrics',
    collapseRubrics: 'Compact Mode',
    viewDetailBtn: 'Summary / Export',
    hoverPrompt: 'Hover S–F to inspect rubric criteria, click to select:',
    hoverEmptyHint: 'Hover over S–F to preview criteria for each tier',
    previewTag: 'Preview',
    rubricToggle: 'Criteria',
    noteToggleTitle: 'Add note',
    notePlaceholder: 'Optional note or standout scene...',
    weightLabel: 'Weight',
    lowCapPrefix: 'Below 5.0 triggers total cap ≤',
    capSectionTitle: 'Score Cap Rules',
    capSectionDesc: 'Check only for major objective flaws. Any category below 5.0 also caps the total automatically.',
    overallCommentLabel: 'Review Summary (shown on exported PNG sheet)',
    overallCommentPlaceholder: 'Key strengths, flaws, or takeaways...',
    clearScoresBtn: 'Clear Scores',
    finishBtn: 'Finish & View Sheet',
    liveSummaryTitle: 'LIVE SUMMARY',
    ptsLabel: 'pts (100-pt scale)',
    benchmarkTitle: 'Community Tier Equivalents',
    capTriggeredLabel: 'Cap active:',
    rawPrefix: 'Raw',
    exportPngBtn: 'Export PNG Sheet',
    exportingBtn: 'Rendering...',
    copyShareBtn: 'Copy Share Link',
    copiedBtn: 'Copied',
    compareBtn: 'Compare',
    editScoreBtn: 'Edit Scores',
    totalScoreLabel: 'TOTAL SCORE',
    esSameTier: 'ErogameScape Tier',
    bgmSameTier: 'Bangumi Tier',
    vndbSameTier: 'VNDB Tier',
    actualScorePrefix: 'Ref',
    medianPrefix: 'Median',
    flagsPrefix: 'Work Flags:',
    reviewCommentHeading: 'REVIEW COMMENT',
    radarHeading: 'DIMENSION RADAR',
    personalWeightTitle: 'Personal Weight Preview',
    personalWeightDesc: 'Test custom category weights without altering standard score',
    personalExpand: 'Customize',
    personalCollapse: 'Hide',
    personalResultLabel: 'Personal Score',
    standardScorePrefix: 'Standard',
    resetWeightsTitle: 'Reset to standard weights',
    sharedBannerTitle: 'Shared Rating Preview (Offline URL)',
    sharedBannerDesc: 'Decoded locally from URL hash with zero server involvement.',
    saveToLibBtn: 'Save to Library',
    rateSameBtn: 'Rate This Work Myself',
    compareNeedTwoTitle: 'At least 2 rated titles required',
    compareNeedTwoDesc: 'Currently {count} title(s) rated. Rate two works to compare their radar charts side by side.',
    compareWorkA: 'Title A (Crimson)',
    compareWorkB: 'Title B (Cobalt)',
    compareTableTitle: 'Category Comparison',
    compareColDim: 'Dimension',
    compareColDelta: 'Delta (A - B)',
    compareOff: 'N/A',
    radarPassLine: 'Baseline',
    radarMinAxes: 'At least 3 active dimensions required',
  },
} as const;

export type TranslationDict = (typeof TRANSLATIONS)['zh'];

interface I18nContextValue {
  locale: Locale;
  setLocale: (next: Locale) => void;
  t: TranslationDict;
}

const I18nContext = createContext<I18nContextValue>({
  locale: 'zh',
  setLocale: () => {},
  t: TRANSLATIONS.zh,
});

function readInitialLocale(): Locale {
  try {
    const saved = localStorage.getItem(LOCALE_STORAGE_KEY);
    if (saved === 'zh' || saved === 'ja' || saved === 'en') return saved;
  } catch {
    // ignore storage errors
  }
  return 'zh';
}

export const I18nProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [locale, setLocaleState] = useState<Locale>(readInitialLocale);

  useEffect(() => {
    document.documentElement.lang = HTML_LANG[locale];
    document.title = PAGE_TITLES[locale];
    try {
      localStorage.setItem(LOCALE_STORAGE_KEY, locale);
    } catch {
      // ignore
    }
  }, [locale]);

  const setLocale = (next: Locale) => {
    setLocaleState(next);
  };

  return (
    <I18nContext.Provider value={{ locale, setLocale, t: TRANSLATIONS[locale] as TranslationDict }}>
      {children}
    </I18nContext.Provider>
  );
};

export function useI18n() {
  return useContext(I18nContext);
}

export function getTranslations(locale: Locale): TranslationDict {
  return TRANSLATIONS[locale] as TranslationDict;
}

export function getWorkTitle(work: WorkMeta, locale: Locale): string {
  const localized = work.localizedTitles?.[locale]?.trim();
  if (localized) return localized;
  if (locale === 'ja' && work.originalTitle?.trim()) return work.originalTitle.trim();
  return work.title;
}

export function getCategoryLabel(catId: string, locale: Locale): string {
  return (
    CATEGORY_LABELS[catId]?.[locale]?.label ??
    ACTIVE_TEMPLATE.categories.find((c) => c.id === catId)?.label ??
    catId
  );
}

export function getCategoryShort(catId: string, locale: Locale): string {
  return (
    CATEGORY_LABELS[catId]?.[locale]?.short ??
    ACTIVE_TEMPLATE.categories.find((c) => c.id === catId)?.shortLabel ??
    catId
  );
}

export function getItemLabel(itemId: string, locale: Locale): string {
  return ITEM_LABELS[itemId]?.[locale] ?? itemId;
}

export function getTierLabel(rank: string, locale: Locale): string {
  return TIER_TEXT[rank]?.[locale]?.label ?? rank;
}

export function getTierSummary(rank: string, locale: Locale): string {
  return TIER_TEXT[rank]?.[locale]?.summary ?? '';
}

export function getRubricGradeLabel(grade: RubricGrade, locale: Locale): {
  label: string;
  shortDesc: string;
} {
  return RUBRIC_GRADE_LABELS[grade][locale];
}

export function getCompletionLabel(level: CompletionLevel, locale: Locale): string {
  return COMPLETION_LABELS[level][locale];
}

export function getCapRuleLabel(ruleId: string, locale: Locale): string {
  return CAP_LABELS[ruleId]?.[locale] ?? ruleId;
}
