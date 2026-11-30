import { ACTIVE_TEMPLATE, calculateScore } from '../engine/scoring';
import type { RatedWorkRecord, ScoreCalculationResult } from '../types/rating';

const COMPLETION_LABEL: Record<string, string> = {
  all_routes: '全线通关',
  main_route: '主线通关',
  partial: '部分体验',
};

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const lines: string[] = [];
  let current = '';
  for (const ch of text) {
    if (ch === '\n') {
      lines.push(current);
      current = '';
      if (lines.length >= maxLines) break;
      continue;
    }
    const next = current + ch;
    if (ctx.measureText(next).width > maxWidth && current) {
      lines.push(current);
      current = ch;
      if (lines.length >= maxLines) break;
    } else {
      current = next;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  if (lines.length === maxLines && text.length > lines.join('').length) {
    lines[maxLines - 1] = `${lines[maxLines - 1].slice(0, -1)}…`;
  }
  return lines;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawRadarOnCanvas(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  result: ScoreCalculationResult
) {
  const activeCats = result.categories.filter((c) => c.applicable);
  const count = activeCats.length;
  if (count < 3) return;

  const angleFor = (i: number) => -Math.PI / 2 + (Math.PI * 2 * i) / count;

  // Grid rings
  for (const level of [2, 4, 6, 8, 10]) {
    const r = (radius * level) / 10;
    ctx.beginPath();
    for (let i = 0; i < count; i++) {
      const a = angleFor(i);
      const px = cx + r * Math.cos(a);
      const py = cy + r * Math.sin(a);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.strokeStyle = '#ddd8cc';
    ctx.lineWidth = level === 10 ? 1.5 : 1;
    ctx.stroke();
  }

  // Commercial pass line (6.8)
  const passR = (radius * ACTIVE_TEMPLATE.passLine) / 10;
  ctx.save();
  ctx.setLineDash([4, 3]);
  ctx.beginPath();
  for (let i = 0; i < count; i++) {
    const a = angleFor(i);
    const px = cx + passR * Math.cos(a);
    const py = cy + passR * Math.sin(a);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.strokeStyle = '#2563eb66';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.restore();

  // Axis lines and labels
  ctx.font = '600 13px "Noto Sans SC", "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < count; i++) {
    const a = angleFor(i);
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + radius * Math.cos(a), cy + radius * Math.sin(a));
    ctx.strokeStyle = '#e5e0d5';
    ctx.lineWidth = 1;
    ctx.stroke();

    const labelR = radius + 24;
    const lx = cx + labelR * Math.cos(a);
    const ly = cy + labelR * Math.sin(a);
    ctx.fillStyle = '#3c4454';
    ctx.fillText(activeCats[i].shortLabel, lx, ly);
  }

  // Data polygon
  ctx.beginPath();
  for (let i = 0; i < count; i++) {
    const val = activeCats[i].score ?? 0;
    const r = (radius * val) / 10;
    const a = angleFor(i);
    const px = cx + r * Math.cos(a);
    const py = cy + r * Math.sin(a);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = 'rgba(217, 78, 59, 0.22)';
  ctx.fill();
  ctx.strokeStyle = '#d94e3b';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Dots
  for (let i = 0; i < count; i++) {
    const val = activeCats[i].score ?? 0;
    const r = (radius * val) / 10;
    const a = angleFor(i);
    ctx.beginPath();
    ctx.arc(cx + r * Math.cos(a), cy + r * Math.sin(a), 4, 0, Math.PI * 2);
    ctx.fillStyle = '#d94e3b';
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
}

export async function exportRatingCardPng(record: RatedWorkRecord): Promise<void> {
  const result = calculateScore({
    flags: record.work.flags,
    scores: record.rating.scores,
    caps: record.rating.caps,
  });

  const width = 960;
  const activeCats = result.categories.filter((c) => c.applicable);
  const hasComment = Boolean(record.rating.overallComment.trim());
  const height = hasComment ? 740 : 620;
  const dpr = 2;

  const canvas = document.createElement('canvas');
  canvas.width = width * dpr;
  canvas.height = height * dpr;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 初始化失败');
  ctx.scale(dpr, dpr);

  // Paper background
  ctx.fillStyle = '#f6f4ef';
  ctx.fillRect(0, 0, width, height);

  // Main card container
  drawRoundedRect(ctx, 28, 28, width - 56, height - 56, 20);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.strokeStyle = '#e3dfd6';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Header band
  drawRoundedRect(ctx, 28, 28, width - 56, 158, 20);
  ctx.fillStyle = '#1c212b';
  ctx.fill();
  ctx.fillRect(28, 146, width - 56, 40);

  // Brand tag
  ctx.fillStyle = '#e85d4a';
  ctx.font = '700 13px "Noto Sans SC", "Microsoft YaHei", sans-serif';
  ctx.fillText(`GALSCALE STANDARD v${result.templateVersion}`, 60, 62);

  // Title
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 28px "Noto Sans SC", "Microsoft YaHei", sans-serif';
  const titleLines = wrapText(ctx, record.work.title, 560, 1);
  ctx.fillText(titleLines[0] ?? record.work.title, 60, 106);

  // Subtitle meta
  const metaParts = [
    record.work.developer,
    record.work.released,
    COMPLETION_LABEL[record.rating.completion],
  ].filter(Boolean);
  ctx.fillStyle = '#b9c0cf';
  ctx.font = '400 14px "Noto Sans SC", "Microsoft YaHei", sans-serif';
  ctx.fillText(metaParts.join('  ·  '), 60, 140);

  // 3-platform benchmark line inside header
  if (result.tier) {
    ctx.fillStyle = '#8fa0bd';
    ctx.font = '400 12px "Noto Sans SC", "Microsoft YaHei", sans-serif';
    ctx.fillText(
      `同档参考：批评空间 ${result.tier.benchmarks.erogamescape}  |  Bangumi ${result.tier.benchmarks.bangumi}  |  VNDB ${result.tier.benchmarks.vndb}`,
      60,
      168
    );
  }

  // Score block on right of header
  const scoreText = result.finalScore !== null ? result.finalScore.toFixed(1) : '--';
  const score100Text = result.score100 !== null ? ` (${result.score100}分)` : '';
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 54px system-ui, -apple-system, sans-serif';
  ctx.fillText(scoreText, width - 64, 114);

  if (result.tier) {
    ctx.fillStyle = '#f3a69b';
    ctx.font = '700 15px "Noto Sans SC", "Microsoft YaHei", sans-serif';
    ctx.fillText(`${result.tier.rank} · ${result.tier.label}${score100Text}`, width - 64, 146);
  }
  ctx.textAlign = 'left';

  // Left: Radar chart
  drawRadarOnCanvas(ctx, 240, 372, 130, result);

  // Right: Category bars
  let barY = 230;
  const barX = 460;
  const barW = 360;

  for (const cat of activeCats) {
    const score = cat.score ?? 0;
    ctx.fillStyle = '#1c212b';
    ctx.font = '600 14px "Noto Sans SC", "Microsoft YaHei", sans-serif';
    ctx.fillText(`${cat.code} ${cat.label}`, barX, barY);

    ctx.fillStyle = '#737c8c';
    ctx.font = '400 12px "Noto Sans SC", sans-serif';
    ctx.fillText(`权重 ${cat.weight}`, barX + 148, barY);

    ctx.textAlign = 'right';
    ctx.fillStyle = cat.triggersLowCap ? '#dc2626' : '#1c212b';
    ctx.font = '700 15px system-ui, sans-serif';
    ctx.fillText(cat.score !== null ? cat.score.toFixed(1) : 'N/A', barX + barW + 46, barY);
    ctx.textAlign = 'left';

    // Track
    drawRoundedRect(ctx, barX, barY + 8, barW, 8, 4);
    ctx.fillStyle = '#efece5';
    ctx.fill();

    // Fill
    if (score > 0) {
      drawRoundedRect(ctx, barX, barY + 8, Math.max(8, (barW * score) / 10), 8, 4);
      ctx.fillStyle = cat.triggersLowCap
        ? '#dc2626'
        : score >= 8.5
          ? '#d94e3b'
          : score >= 7.5
            ? '#0f766e'
            : '#334680';
      ctx.fill();
    }

    barY += 36;
  }

  // Applied cap warning badge
  if (result.appliedTotalCap) {
    drawRoundedRect(ctx, 60, 530, width - 120, 34, 8);
    ctx.fillStyle = '#fef2f2';
    ctx.fill();
    ctx.strokeStyle = '#fecaca';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#b91c1c';
    ctx.font = '600 13px "Noto Sans SC", "Microsoft YaHei", sans-serif';
    ctx.fillText(
      `⚠ 已触发封顶规则：${result.appliedTotalCap.reason}（加权原始分 ${result.rawScore?.toFixed(2)}）`,
      76,
      552
    );
  }

  // Overall comment box
  if (hasComment) {
    const commentY = 578;
    drawRoundedRect(ctx, 60, commentY, width - 120, 94, 12);
    ctx.fillStyle = '#f8f6f1';
    ctx.fill();
    ctx.fillStyle = '#3c4454';
    ctx.font = '400 14px "Noto Sans SC", "Microsoft YaHei", sans-serif';
    const lines = wrapText(ctx, `总评：${record.rating.overallComment.trim()}`, width - 156, 3);
    lines.forEach((line, idx) => {
      ctx.fillText(line, 78, commentY + 28 + idx * 24);
    });
  }

  // Footer
  ctx.fillStyle = '#8b92a1';
  ctx.font = '400 12px "Noto Sans SC", sans-serif';
  ctx.fillText(
    `Generated by GalScale v${result.templateVersion} · 商业及格线 6.8 · ${record.rating.updatedAt.slice(0, 10)}`,
    60,
    height - 46
  );

  // Trigger download
  const dataUrl = canvas.toDataURL('image/png');
  const a = document.createElement('a');
  const safeName = record.work.title.replace(/[\\/:*?"<>|]/g, '_').slice(0, 40);
  a.href = dataUrl;
  a.download = `GalScale-${safeName}-${scoreText}.png`;
  a.click();
}
