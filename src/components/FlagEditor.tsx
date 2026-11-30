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
    effect: '激活 D3 配音演出（CV）',
  },
  {
    key: 'songs',
    question: '有 OP、ED 或插曲吗？',
    effect: '激活 D2 主题曲与插入歌',
  },
  {
    key: 'multiRoute',
    question: '有多个独立攻略线路吗？',
    effect: '激活 B4 路线均衡度',
  },
  {
    key: 'extras',
    question: '有后日谈、番外或鉴赏室吗？',
    effect: '激活 F3 鉴赏与额外内容',
  },
  {
    key: 'adult',
    question: '含成人场景（R18）吗？',
    effect: '激活 S 实用性 / H场景（权重 8）',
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
    label: '纯阅读 AVG (none)',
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
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-[#dfe4ec] bg-[#f8f9fc] px-3 py-2 text-xs text-[#536078]">
        <span>事实开关决定适用的评价维度；六大核心维固定合计 100 权重。</span>
        <span className="font-score font-bold text-[#1c2434]">当前总权重：{totalWeight}</span>
      </div>

      {/* Boolean flags */}
      <div className="grid gap-2 sm:grid-cols-2">
        {BOOL_FLAGS.map((item) => {
          const checked = flags[item.key];
          const hint = hints?.[item.key];
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => onChange({ ...flags, [item.key]: !checked })}
              className={`flex flex-col items-start gap-1 rounded border p-2.5 text-left transition ${
                checked
                  ? 'border-[#192236] bg-white'
                  : 'border-[#dfe4ec] bg-[#f8f9fc] text-[#536078] hover:border-[#c8d1df]'
              }`}
            >
              <div className="flex w-full items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#1c2434]">{item.question}</span>
                <span
                  className={`shrink-0 rounded-[3px] px-2 py-0.5 text-[11px] font-bold ${
                    checked ? 'bg-[#192236] text-white' : 'bg-[#e3e8f0] text-[#536078]'
                  }`}
                >
                  {checked ? '是' : '否'}
                </span>
              </div>
              <span className="text-[11px] text-[#536078]">{item.effect}</span>
              {hint && (
                <span className="mt-0.5 inline-flex items-center gap-1 text-[10.5px] text-[#2f66b0]">
                  <Sparkles className="h-3 w-3 shrink-0" />
                  {hint}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Gameplay tri-state */}
      <div className="rounded border border-[#dfe4ec] bg-white p-3">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-xs font-bold text-[#1c2434]">玩法系统等级（gameplay）</div>
            <div className="text-[11px] text-[#536078]">
              严格按下方规则判定，决定是否激活 H 玩法系统
            </div>
          </div>
          {hints?.gameplay && (
            <span className="inline-flex items-center gap-1 rounded bg-[#eef3fa] px-2 py-0.5 text-[10.5px] font-medium text-[#2f66b0]">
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
                className={`flex flex-col items-start rounded border p-2.5 text-left transition ${
                  active
                    ? 'border-[#e04868] bg-[#fdf0f3]'
                    : 'border-[#dfe4ec] bg-[#f8f9fc] hover:border-[#c8d1df]'
                }`}
              >
                <span className="text-xs font-bold text-[#1c2434]">{opt.label}</span>
                <span
                  className={`mt-1 rounded-[3px] px-1.5 py-0.5 font-score text-[10px] font-bold ${
                    active ? 'bg-[#e04868] text-white' : 'bg-[#e3e8f0] text-[#536078]'
                  }`}
                >
                  {opt.weightText}
                </span>
                <p className="mt-1.5 text-[11px] leading-relaxed text-[#536078]">{opt.rule}</p>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
