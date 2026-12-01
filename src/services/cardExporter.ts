import { ACTIVE_TEMPLATE, calculateScore } from '../engine/scoring';
import {
  getCategoryLabel,
  getCategoryShort,
  getCompletionLabel,
  getTierLabel,
  getTranslations,
  getWorkTitle,
  type Locale,
} from '../i18n';
import type { RatedWorkRecord, ScoreCalculationResult } from '../types/rating';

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

function drawRadarOnCanvas(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  result: ScoreCalculationResult,
  locale: Locale
) {
  const activeCats = result.categories.filter((c) => c.applicable);
  const count = activeCats.length;
  if (count < 3) return;

  const angleFor = (i: number) => -Math.PI / 2 + (Math.PI * 2 * i) / count;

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
    ctx.strokeStyle = '#d5dce7';
    ctx.lineWidth = level === 10 ? 1.4 : 0.9;
    ctx.stroke();
  }

  // Commercial baseline (5.8)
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
  ctx.strokeStyle = '#2f66b088';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.restore();

  ctx.font = '600 13px "Hiragino Sans", "Noto Sans CJK SC", "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < count; i++) {
    const a = angleFor(i);
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + radius * Math.cos(a), cy + radius * Math.sin(a));
    ctx.strokeStyle = '#dfe4ec';
    ctx.lineWidth = 1;
    ctx.stroke();

    const labelR = radius + 24;
    const lx = cx + labelR * Math.cos(a);
    const ly = cy + labelR * Math.sin(a);
    ctx.fillStyle = '#1c2434';
    ctx.fillText(getCategoryShort(activeCats[i].id, locale), lx, ly);
  }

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
  ctx.fillStyle = 'rgba(224, 72, 104, 0.2)';
  ctx.fill();
  ctx.strokeStyle = '#e04868';
  ctx.lineWidth = 2.2;
  ctx.stroke();

  for (let i = 0; i < count; i++) {
    const val = activeCats[i].score ?? 0;
    const r = (radius * val) / 10;
    const a = angleFor(i);
    ctx.beginPath();
    ctx.arc(cx + r * Math.cos(a), cy + r * Math.sin(a), 3.8, 0, Math.PI * 2);
    ctx.fillStyle = '#e04868';
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
}

export async function exportRatingCardPng(
  record: RatedWorkRecord,
  locale: Locale = 'zh'
): Promise<void> {
  const t = getTranslations(locale);
  const result = calculateScore({
    flags: record.work.flags,
    scores: record.rating.scores,
    caps: record.rating.caps,
  });

  const displayTitle = getWorkTitle(record.work, locale);
  const width = 960;
  const activeCats = result.categories.filter((c) => c.applicable);
  const hasComment = Boolean(record.rating.overallComment.trim());
  const height = hasComment ? 730 : 615;
  const dpr = 2;

  const canvas = document.createElement('canvas');
  canvas.width = width * dpr;
  canvas.height = height * dpr;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 初始化失败');
  ctx.scale(dpr, dpr);

  ctx.fillStyle = '#f3f5f8';
  ctx.fillRect(0, 0, width, height);

  const sheetX = 24;
  const sheetY = 24;
  const sheetW = width - 48;
  const sheetH = height - 48;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(sheetX, sheetY, sheetW, sheetH);
  ctx.strokeStyle = '#c8d1df';
  ctx.lineWidth = 1;
  ctx.strokeRect(sheetX, sheetY, sheetW, sheetH);

  ctx.fillStyle = '#e04868';
  ctx.fillRect(sheetX, sheetY, 8, sheetH);

  const headerH = 148;
  ctx.fillStyle = '#192236';
  ctx.fillRect(sheetX + 8, sheetY, sheetW - 8, headerH);

  ctx.fillStyle = '#e04868';
  ctx.font = '700 12px "DIN Alternate", "Segoe UI", sans-serif';
  ctx.fillText(`GALSCALE REVIEW SHEET // v${result.templateVersion}`, sheetX + 34, sheetY + 34);

  ctx.fillStyle = '#ffffff';
  ctx.font = '700 26px "Hiragino Sans", "Noto Sans CJK SC", "Microsoft YaHei", sans-serif';
  const titleLines = wrapText(ctx, displayTitle, 560, 1);
  ctx.fillText(titleLines[0] ?? displayTitle, sheetX + 34, sheetY + 76);

  const metaParts = [
    record.work.developer,
    record.work.released,
    getCompletionLabel(record.rating.completion, locale),
  ].filter(Boolean);
  ctx.fillStyle = '#b9c4d6';
  ctx.font = '400 13px "Hiragino Sans", "Microsoft YaHei", sans-serif';
  ctx.fillText(metaParts.join('  ·  '), sheetX + 34, sheetY + 108);

  // Auto-extracted strengths & weaknesses line inside header bottom
  const profileParts: string[] = [];
  if (result.strengths.length > 0) {
    profileParts.push(
      `${t.strengthsLabel}: ${result.strengths
        .map((s) => `${getCategoryShort(s.id, locale)} ${s.score.toFixed(1)} (+${s.delta.toFixed(1)})`)
        .join(' / ')}`
    );
  }
  if (result.weaknesses.length > 0) {
    profileParts.push(
      `${t.weaknessesLabel}: ${result.weaknesses
        .map((w) => `${getCategoryShort(w.id, locale)} ${w.score.toFixed(1)} (${w.delta.toFixed(1)})`)
        .join(' / ')}`
    );
  }
  if (profileParts.length > 0) {
    ctx.fillStyle = '#8fa0bd';
    ctx.font = '400 11.5px "Hiragino Sans", "Microsoft YaHei", sans-serif';
    ctx.fillText(profileParts.join('   |   '), sheetX + 34, sheetY + 132);
  }

  const score100Text = result.score100 !== null ? `${result.score100}` : '--';
  const score10Text = result.finalScore !== null ? result.finalScore.toFixed(1) : '--';
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 54px "DIN Alternate", "Bahnschrift", "Segoe UI", sans-serif';
  ctx.fillText(score100Text, width - 54, sheetY + 80);

  if (result.tier) {
    ctx.fillStyle = '#f3a6b6';
    ctx.font = '700 13.5px "Hiragino Sans", "Microsoft YaHei", sans-serif';
    ctx.fillText(
      `${score10Text} / 10  ·  ${result.tier.rank} ${getTierLabel(result.tier.rank, locale)}`,
      width - 54,
      sheetY + 112
    );
  }
  if (result.baseScore !== null) {
    ctx.fillStyle = '#9aa8bf';
    ctx.font = '400 11px "DIN Alternate", "Hiragino Sans", sans-serif';
    ctx.fillText(
      result.peakBonus > 0
        ? `${t.baseAvgLabel} ${result.baseScore.toFixed(2)} + ${t.peakBonusLabel} ${result.peakBonus.toFixed(2)}`
        : `${t.baseAvgLabel} ${result.baseScore.toFixed(2)}`,
      width - 54,
      sheetY + 133
    );
  }
  ctx.textAlign = 'left';

  drawRadarOnCanvas(ctx, 236, 360, 128, result, locale);

  let barY = 224;
  const barX = 460;
  const barW = 368;

  for (const cat of activeCats) {
    const score = cat.score ?? 0;
    ctx.fillStyle = '#1c2434';
    ctx.font = '600 13.5px "Hiragino Sans", "Microsoft YaHei", sans-serif';
    ctx.fillText(`${cat.code} ${getCategoryLabel(cat.id, locale)}`, barX, barY);

    ctx.fillStyle = '#8490a6';
    ctx.font = '400 11.5px "DIN Alternate", "Microsoft YaHei", sans-serif';
    ctx.fillText(`W:${cat.weight}`, barX + 178, barY);

    ctx.textAlign = 'right';
    ctx.fillStyle = cat.triggersLowCap ? '#c82348' : '#1c2434';
    ctx.font = '700 14.5px "DIN Alternate", "Segoe UI", sans-serif';
    ctx.fillText(cat.score !== null ? cat.score.toFixed(1) : 'N/A', barX + barW + 46, barY);
    ctx.textAlign = 'left';

    ctx.fillStyle = '#edf0f5';
    ctx.fillRect(barX, barY + 8, barW, 7);

    if (score > 0) {
      ctx.fillStyle = cat.triggersLowCap
        ? '#c82348'
        : score >= 8.2
          ? '#e04868'
          : '#2f66b0';
      ctx.fillRect(barX, barY + 8, Math.max(6, (barW * score) / 10), 7);
    }

    barY += 36;
  }

  if (result.appliedTotalCap) {
    ctx.fillStyle = '#fdf0f3';
    ctx.fillRect(sheetX + 34, 522, sheetW - 64, 30);
    ctx.strokeStyle = '#f2cbd4';
    ctx.lineWidth = 1;
    ctx.strokeRect(sheetX + 34, 522, sheetW - 64, 30);
    ctx.fillStyle = '#c82348';
    ctx.font = '600 12px "Hiragino Sans", "Microsoft YaHei", sans-serif';
    ctx.fillText(
      `${t.capTriggeredLabel} ${result.appliedTotalCap.reason} (${t.rawPrefix} ${result.rawScore?.toFixed(2)})`,
      sheetX + 48,
      541
    );
  }

  if (hasComment) {
    const commentY = 566;
    ctx.fillStyle = '#f8f9fc';
    ctx.fillRect(sheetX + 34, commentY, sheetW - 64, 92);
    ctx.strokeStyle = '#dfe4ec';
    ctx.lineWidth = 1;
    ctx.strokeRect(sheetX + 34, commentY, sheetW - 64, 92);

    ctx.fillStyle = '#1c2434';
    ctx.font = '400 13.5px "Hiragino Sans", "Microsoft YaHei", sans-serif';
    const lines = wrapText(
      ctx,
      `${t.reviewCommentHeading}：${record.rating.overallComment.trim()}`,
      sheetW - 96,
      3
    );
    lines.forEach((line, idx) => {
      ctx.fillText(line, sheetX + 50, commentY + 28 + idx * 24);
    });
  }

  ctx.fillStyle = '#8490a6';
  ctx.font = '400 11.5px "DIN Alternate", "Hiragino Sans", sans-serif';
  ctx.fillText(
    `GalScale v${result.templateVersion} · ${t.radarPassLine} ${ACTIVE_TEMPLATE.passLine.toFixed(1)} · ${record.rating.updatedAt.slice(0, 10)}`,
    sheetX + 34,
    height - 42
  );

  const dataUrl = canvas.toDataURL('image/png');
  const a = document.createElement('a');
  const safeName = displayTitle.replace(/[\\/:*?"<>|]/g, '_').slice(0, 40);
  a.href = dataUrl;
  a.download = `GalScale-${safeName}-${score100Text}.png`;
  a.click();
}
