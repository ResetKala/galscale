import React from 'react';
import { Sparkles } from 'lucide-react';
import type { GameplayLevel, WorkFlags } from '../types/rating';

interface FlagEditorProps {
  flags: WorkFlags;
  hints?: Partial<Record<keyof WorkFlags, string>>;
  onChange: (next: WorkFlags) => void;
}

const BOOL_FLAGS: Array<{
  key: 'voice' | 'songs' | 'multiRoute' | 'extras' | 'adult';
  question: string;
  effect: string;
}> = [
  {
    key: 'voice',
    question: '主要剧情有语音吗？',
    effect: '激活 D3 声优配音表现（CV）',
  },
  {
    key: 'songs',
    question: '有 OP、ED 或插曲吗？',
    effect: '激活 D2 OP / ED 与插入歌',
  },
  {
    key: 'multiRoute',
    question: '有多个独立攻略线路吗？',
    effect: '激活 B4 多线质量均衡度',
  },
  {
    key: 'extras',
    question: '有后日谈、番外、小游戏或画廊吗？',
    effect: '激活 F3 通关后与额外内容',
  },
  {
    key: 'adult',
    question: '含成人场景（R18）吗？',
    effect: '激活 S 成人场景 / 实用性模块（权重 8）',
  },
];

const GAMEPLAY_OPTIONS: Array<{
  value: GameplayLevel;
  label: string;
  weightText: string;
  rule: string;
}> = [
  {
    value: 'none',
    label: '无玩法 (none)',
    weightText: '关闭 H 模块',
    rule: '除选项外没有任何需要操作的系统',
  },
  {
    value: 'aux',
    label: '辅助玩法 (aux)',
    weightText: 'H 权重 10',
    rule: '有玩法，但跳过或失败后仍可继续主线，或仅为小游戏',
  },
  {
    value: 'core',
    label: '核心玩法 (core)',
    weightText: 'H 权重 25',
    rule: '必须通过战斗、经营、解谜、迷宫等系统才能推进主线',
  },
];

export const FlagEditor: React.FC<FlagEditorProps> = ({ flags, hints, onChange }) => {
  const totalWeight =
    100 +
    (flags.gameplay === 'aux' ? 10 : flags.gameplay === 'core' ? 25 : 0) +
    (flags.adult ? 8 : 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#e3dfd6] bg-[#faf8f4] px-3.5 py-2.5 text-xs text-[#5b6475]">
        <span>事实开关仅描述作品客观属性；六大核心维固定合计 100 权重，条件模块开启后自动归一化。</span>
        <span className="font-semibold text-[#1c212b] tabular-nums">
          当前激活总权重：{totalWeight}
        </span>
      </div>

      {/* Boolean flags */}
      <div className="grid gap-2.5 sm:grid-cols-2">
        {BOOL_FLAGS.map((item) => {
          const checked = flags[item.key];
          const hint = hints?.[item.key];
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => onChange({ ...flags, [item.key]: !checked })}
              className={`flex flex-col items-start gap-1 rounded-xl border p-3 text-left transition ${
                checked
                  ? 'border-[#1c212b] bg-white shadow-xs'
                  : 'border-[#e3dfd6] bg-[#f8f6f1] text-[#5b6475] hover:border-[#c9c3b6]'
              }`}
            >
              <div className="flex w-full items-center justify-between gap-2">
                <span className="text-sm font-semibold text-[#1c212b]">{item.question}</span>
                <span
                  className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${
                    checked
                      ? 'bg-[#1c212b] text-white'
                      : 'bg-[#e7e3da] text-[#5b6475]'
                  }`}
                >
                  {checked ? '是' : '否'}
                </span>
              </div>
              <span className="text-xs text-[#5b6475]">{item.effect}</span>
              {hint && (
                <span className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-[#334680]">
                  <Sparkles className="h-3 w-3 shrink-0" />
                  {hint}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Gameplay tri-state */}
      <div className="rounded-xl border border-[#e3dfd6] bg-white p-3.5">
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-sm font-semibold text-[#1c212b]">玩法系统等级（gameplay）</div>
            <div className="text-xs text-[#5b6475]">严格按下方判定规则选择，决定是否激活 H 玩法模块</div>
          </div>
          {hints?.gameplay && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#eef1f8] px-2.5 py-0.5 text-[11px] font-medium text-[#334680]">
              <Sparkles className="h-3 w-3" />
              {hints.gameplay}
            </span>
          )}
        </div>
        <div className="grid gap-2 sm:grid-cols-3">
          {GAMEPLAY_OPTIONS.map((opt) => {
            const active = flags.gameplay === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => onChange({ ...flags, gameplay: opt.value })}
                className={`flex flex-col items-start rounded-lg border p-2.5 text-left transition ${
                  active
                    ? 'border-[#d94e3b] bg-[#fdebe8]/60'
                    : 'border-[#e3dfd6] bg-[#faf8f4] hover:border-[#c9c3b6]'
                }`}
              >
                <div className="flex w-full items-center justify-between gap-1">
                  <span className="text-xs font-bold text-[#1c212b]">{opt.label}</span>
                </div>
                <span
                  className={`mt-1 rounded px-1.5 py-0.5 text-[11px] font-semibold ${
                    active ? 'bg-[#d94e3b] text-white' : 'bg-[#e7e3da] text-[#5b6475]'
                  }`}
                >
                  {opt.weightText}
                </span>
                <p className="mt-1.5 text-[11px] leading-relaxed text-[#5b6475]">{opt.rule}</p>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
