import type { VisualAid, VisualItemKind } from '../math/types';

function renderItemGlyph(kind: VisualItemKind, cx: number, cy: number, size: number, crossed = false): string {
  const opacity = crossed ? '0.4' : '1';
  let shape = '';

  if (kind === 'star') {
    const pts: string[] = [];
    for (let i = 0; i < 10; i += 1) {
      const ang = (Math.PI / 5) * i - Math.PI / 2;
      const r = i % 2 === 0 ? size : size * 0.45;
      pts.push(`${(cx + Math.cos(ang) * r).toFixed(1)},${(cy + Math.sin(ang) * r).toFixed(1)}`);
    }
    shape = `<polygon points="${pts.join(' ')}" fill="#facc15" stroke="#ca8a04" stroke-width="1.6"/>`;
  } else if (kind === 'apple') {
    shape = `
      <circle cx="${cx}" cy="${cy + 2}" r="${size * 0.8}" fill="#f43f5e" stroke="#be123c" stroke-width="1.5"/>
      <path d="M${cx} ${cy - size * 0.65} Q${cx + 4} ${cy - size * 1.15} ${cx + 7} ${cy - size * 0.7}" fill="none" stroke="#15803d" stroke-width="2.2" stroke-linecap="round"/>
      <ellipse cx="${cx - 3}" cy="${cy - 1}" rx="${size * 0.2}" ry="${size * 0.35}" fill="#fda4af" opacity="0.7"/>
    `;
  } else if (kind === 'rocket') {
    shape = `
      <path d="M${cx} ${cy - size} Q${cx + size * 0.6} ${cy - size * 0.1} ${cx + size * 0.45} ${cy + size * 0.7} L${cx - size * 0.45} ${cy + size * 0.7} Q${cx - size * 0.6} ${cy - size * 0.1} ${cx} ${cy - size} Z" fill="#38bdf8" stroke="#0369a1" stroke-width="1.5"/>
      <circle cx="${cx}" cy="${cy - size * 0.1}" r="${size * 0.25}" fill="#e0f2fe"/>
      <polygon points="${cx - size * 0.3},${cy + size * 0.7} ${cx},${cy + size * 1.1} ${cx + size * 0.3},${cy + size * 0.7}" fill="#f97316"/>
    `;
  } else {
    shape = `
      <circle cx="${cx}" cy="${cy}" r="${size * 0.72}" fill="#a855f7" stroke="#6b21a8" stroke-width="1.5"/>
      <ellipse cx="${cx}" cy="${cy + 1}" rx="${size * 1.12}" ry="${size * 0.32}" fill="none" stroke="#facc15" stroke-width="2.2"/>
    `;
  }

  const crossMark = crossed
    ? `<line x1="${cx - size}" y1="${cy - size}" x2="${cx + size}" y2="${cy + size}" stroke="#ef4444" stroke-width="3" stroke-linecap="round"/>
       <line x1="${cx + size}" y1="${cy - size}" x2="${cx - size}" y2="${cy + size}" stroke="#ef4444" stroke-width="3" stroke-linecap="round"/>`
    : '';

  return `<g opacity="${opacity}">${shape}</g>${crossMark}`;
}

export function renderVisualAidSvg(aid: VisualAid): string {
  if (aid.kind === 'count_items') {
    const cols = Math.min(5, aid.count);
    const rows = Math.ceil(aid.count / cols);
    const cell = 42;
    const width = Math.max(160, cols * cell + 24);
    const height = rows * cell + 20;
    const items: string[] = [];

    for (let i = 0; i < aid.count; i += 1) {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const rowCount = row === rows - 1 ? aid.count - row * cols : cols;
      const rowOffset = ((cols - rowCount) * cell) / 2;
      const cx = 12 + rowOffset + col * cell + cell / 2;
      const cy = 10 + row * cell + cell / 2;
      items.push(renderItemGlyph(aid.item, cx, cy, 14));
    }

    return `<svg viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="Gambar hitung ${aid.count} benda">${items.join('')}</svg>`;
  }

  if (aid.kind === 'combine_items') {
    if (aid.operator === '+') {
      const cell = 34;
      const leftCols = Math.min(3, aid.left);
      const rightCols = Math.min(3, aid.right);
      const leftRows = Math.ceil(aid.left / leftCols);
      const rightRows = Math.ceil(aid.right / rightCols);
      const rows = Math.max(leftRows, rightRows);
      const leftW = leftCols * cell + 16;
      const rightW = rightCols * cell + 16;
      const gap = 34;
      const width = leftW + gap + rightW + 16;
      const height = Math.max(76, rows * cell + 20);
      const parts: string[] = [];

      parts.push(`<rect x="6" y="6" width="${leftW}" height="${height - 12}" rx="12" fill="#e0f2fe"/>`);
      for (let i = 0; i < aid.left; i += 1) {
        const cx = 14 + (i % leftCols) * cell + cell / 2;
        const cy = 12 + Math.floor(i / leftCols) * cell + cell / 2;
        parts.push(renderItemGlyph(aid.item, cx, cy, 12));
      }

      parts.push(
        `<text x="${6 + leftW + gap / 2}" y="${height / 2 + 8}" text-anchor="middle" font-family="Lexend, Andika, sans-serif" font-size="26" font-weight="700" fill="#0284c7">+</text>`
      );

      const rightStart = 6 + leftW + gap;
      parts.push(`<rect x="${rightStart}" y="6" width="${rightW}" height="${height - 12}" rx="12" fill="#fef3c7"/>`);
      for (let i = 0; i < aid.right; i += 1) {
        const cx = rightStart + 8 + (i % rightCols) * cell + cell / 2;
        const cy = 12 + Math.floor(i / rightCols) * cell + cell / 2;
        parts.push(renderItemGlyph(aid.item, cx, cy, 12));
      }

      return `<svg viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="Visual ${aid.left} ditambah ${aid.right}">${parts.join('')}</svg>`;
    }

    // Subtraction: draw `left` items with last `right` items crossed out
    const cols = Math.min(5, aid.left);
    const rows = Math.ceil(aid.left / cols);
    const cell = 40;
    const width = Math.max(160, cols * cell + 24);
    const height = rows * cell + 20;
    const keepCount = Math.max(0, aid.left - aid.right);
    const items: string[] = [];

    for (let i = 0; i < aid.left; i += 1) {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const cx = 12 + col * cell + cell / 2;
      const cy = 10 + row * cell + cell / 2;
      items.push(renderItemGlyph(aid.item, cx, cy, 13, i >= keepCount));
    }

    return `<svg viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="Visual ${aid.left} dikurangi ${aid.right}">${items.join('')}</svg>`;
  }

  if (aid.kind === 'compare_groups') {
    const cell = 32;
    const boxW = 126;
    const rows = Math.max(Math.ceil(aid.left / 3), Math.ceil(aid.right / 3));
    const height = Math.max(82, rows * cell + 28);
    const width = boxW * 2 + 44;
    const parts: string[] = [];

    parts.push(`<rect x="6" y="6" width="${boxW}" height="${height - 12}" rx="12" fill="#e0f2fe" stroke="#7dd3fc" stroke-width="2"/>`);
    for (let i = 0; i < aid.left; i += 1) {
      const cx = 18 + (i % 3) * cell + cell / 2;
      const cy = 14 + Math.floor(i / 3) * cell + cell / 2;
      parts.push(renderItemGlyph(aid.item, cx, cy, 11));
    }

    parts.push(
      `<text x="${width / 2}" y="${height / 2 + 6}" text-anchor="middle" font-family="Lexend, Andika, sans-serif" font-size="16" font-weight="700" fill="#475569">VS</text>`
    );

    const rightX = boxW + 38;
    parts.push(`<rect x="${rightX}" y="6" width="${boxW}" height="${height - 12}" rx="12" fill="#fef3c7" stroke="#fcd34d" stroke-width="2"/>`);
    for (let i = 0; i < aid.right; i += 1) {
      const cx = rightX + 12 + (i % 3) * cell + cell / 2;
      const cy = 14 + Math.floor(i / 3) * cell + cell / 2;
      parts.push(renderItemGlyph(aid.item, cx, cy, 11));
    }

    return `<svg viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="Perbandingan ${aid.left} dan ${aid.right}">${parts.join('')}</svg>`;
  }

  if (aid.kind === 'fraction_bar') {
    const barW = 280;
    const barH = 48;
    const segW = barW / aid.denominator;
    const segs: string[] = [];

    for (let i = 0; i < aid.denominator; i += 1) {
      const fill = i < aid.numerator ? '#38bdf8' : '#e2e8f0';
      segs.push(
        `<rect x="${10 + i * segW}" y="12" width="${segW}" height="${barH}" fill="${fill}" stroke="#0f172a" stroke-width="2"/>`
      );
    }

    return `<svg viewBox="0 0 300 72" width="300" height="72" role="img" aria-label="Diagram pecahan ${aid.numerator} dari ${aid.denominator}">${segs.join('')}</svg>`;
  }

  // groups_grid (multiplication visual)
  const cell = 28;
  const width = Math.max(150, aid.cols * cell + 28);
  const height = aid.rows * cell + 24;
  const parts: string[] = [];

  for (let r = 0; r < aid.rows; r += 1) {
    parts.push(
      `<rect x="8" y="${10 + r * cell}" width="${width - 16}" height="${cell - 4}" rx="8" fill="${r % 2 === 0 ? '#e0f2fe' : '#fef3c7'}"/>`
    );
    for (let c = 0; c < aid.cols; c += 1) {
      const cx = 14 + c * cell + cell / 2;
      const cy = 10 + r * cell + (cell - 4) / 2;
      parts.push(renderItemGlyph(aid.item, cx, cy, 9));
    }
  }

  return `<svg viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="Grid ${aid.rows} kali ${aid.cols}">${parts.join('')}</svg>`;
}
