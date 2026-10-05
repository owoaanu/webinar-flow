// Reactive store and canvas utilities for Quote Studio and batch export
import { writable, get } from 'svelte/store';
import JSZip from 'jszip';
import { activeWebinar, showSpinner, hideSpinner } from './webinar';
import { api, showToast, type QuoteItem } from '../api';

export const selectedQuoteIndices = writable<Set<number>>(new Set());
export const isStudioOpen = writable<boolean>(false);
export const activeStudioQuoteIndex = writable<number>(0);
export const customTemplateUrl = writable<string>('/templates/quote_template_mrg1010_clean.png');

let cachedTemplateImg: HTMLImageElement | null = null;
let currentTemplateSrc = '';

export async function ensureTemplateLoaded(overrideUrl?: string): Promise<HTMLImageElement> {
  const targetUrl = overrideUrl || get(customTemplateUrl) || '/templates/quote_template_mrg1010_clean.png';
  if (cachedTemplateImg && cachedTemplateImg.complete && currentTemplateSrc === targetUrl) {
    return cachedTemplateImg;
  }
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      cachedTemplateImg = img;
      currentTemplateSrc = targetUrl;
      resolve(img);
    };
    img.onerror = () => reject(new Error('Failed to load quote template image.'));
    img.src = targetUrl;
  });
}

export function toggleQuoteSelection(index: number) {
  selectedQuoteIndices.update(set => {
    const next = new Set(set);
    if (next.has(index)) next.delete(index);
    else next.add(index);
    return next;
  });
}

export function toggleSelectAll(quotesCount: number) {
  selectedQuoteIndices.update(set => {
    if (set.size === quotesCount) {
      return new Set();
    } else {
      const next = new Set<number>();
      for (let i = 0; i < quotesCount; i++) next.add(i);
      return next;
    }
  });
}

export function openStudio(index: number) {
  activeStudioQuoteIndex.set(index);
  isStudioOpen.set(true);
}

export function closeStudio() {
  isStudioOpen.set(false);
}

export function getFormattedEpisode(webinarEpisode?: string): string {
  const ep = webinarEpisode || '07';
  const clean = ep.toString().replace(/[^0-9]/g, '');
  return `EPISODE ${clean ? clean.padStart(2, '0') : ep}`;
}

export function getWrappedLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const paragraphs = text.split('\n');
  const allLines: string[] = [];

  paragraphs.forEach(paragraph => {
    const words = paragraph.split(/\s+/);
    let currentLine = '';

    words.forEach(word => {
      const testLine = currentLine ? `${currentLine} ${word}` : word;
      const metrics = ctx.measureText(testLine);
      if (metrics.width > maxWidth && currentLine) {
        allLines.push(currentLine);
        currentLine = word;
      } else {
        currentLine = testLine;
      }
    });
    if (currentLine) {
      allLines.push(currentLine);
    }
  });

  return allLines;
}

export function drawQuoteCard(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  quoteObj: QuoteItem,
  customOptions?: Partial<{
    text: string;
    fontSize: number;
    textAlign: 'left' | 'center' | 'right';
    fontWeight: string;
    fontStyle: string;
    fontFamily: string;
    lineHeight: number;
    textColor: string;
    episodeLabel: string;
    seriesCode: string;
    title: string;
    showBottomMeta: boolean;
    episodeFontSize?: number;
    titleFontSize?: number;
  }>
) {
  const webinar = get(activeWebinar);

  // 1. Draw Template Graphic Background
  ctx.drawImage(img, 0, 0, 1024, 1024);

  // 2. Draw Bottom Metadata (Optional - neatly styled at the bottom green area)
  const showBottomMeta = customOptions?.showBottomMeta !== false;
  if (showBottomMeta) {
    const epLabel = (customOptions?.episodeLabel || quoteObj.custom_episode || getFormattedEpisode(webinar?.episode_number)).toUpperCase();
    const epTitle = customOptions?.title || quoteObj.custom_title || webinar?.title || "Don't Ignore Red Flags";
    const epFontSize = Number(customOptions?.episodeFontSize || (quoteObj as any).episode_font_size || 30);
    const configuredTitleSize = Number(customOptions?.titleFontSize || (quoteObj as any).title_font_size || 34);

    if (epLabel) {
      ctx.save();
      ctx.font = `900 ${epFontSize}px "Montserrat Black", Montserrat, sans-serif`;
      ctx.fillStyle = '#C5A059';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if ('letterSpacing' in ctx) (ctx as any).letterSpacing = '2px';
      ctx.fillText(epLabel, 512, 895);
      ctx.restore();
    }

    if (epTitle) {
      ctx.save();
      let activeTitleFontSize = configuredTitleSize;
      ctx.font = `600 ${activeTitleFontSize}px Montserrat, sans-serif`;
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      while (ctx.measureText(epTitle).width > 740 && activeTitleFontSize > 14) {
        activeTitleFontSize -= 1;
        ctx.font = `600 ${activeTitleFontSize}px Montserrat, sans-serif`;
      }
      ctx.fillText(epTitle, 512, 935);
      ctx.restore();
    }
  }

  // 3. Draw Custom Series Code (Top Right) if modified from MRG 1010
  const seriesCode = customOptions?.seriesCode || quoteObj.custom_series || 'MRG 1010';
  if (seriesCode && seriesCode !== 'MRG 1010') {
    ctx.save();
    ctx.fillStyle = '#0a2312';
    ctx.fillRect(680, 60, 260, 60);
    ctx.font = '600 34px Montserrat, sans-serif';
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(seriesCode, 905, 90);
    ctx.restore();
  }

  // 4. Draw Quote inside Speech Bubble (perfectly centered between quotation mark and footer attribution)
  const rawText = customOptions?.text !== undefined ? customOptions.text : (quoteObj.custom_quote || quoteObj.quote || '');
  const text = rawText.trim();
  if (!text) return;

  const boxX = 180;
  const boxWidth = 664;
  const boxY = 245;
  const boxHeight = 375;
  const centerX = 512;

  const fontSize = customOptions?.fontSize || quoteObj.font_size || 32;
  const fontWeight = customOptions?.fontWeight || quoteObj.font_weight || '500';
  const fontStyle = customOptions?.fontStyle || quoteObj.font_style || 'normal';
  const fontFamily = customOptions?.fontFamily || quoteObj.font_family || 'Montserrat';
  const lineHeightRatio = customOptions?.lineHeight || quoteObj.line_height || 1.45;
  const lineHeight = fontSize * lineHeightRatio;
  const textAlign = customOptions?.textAlign || quoteObj.text_align || 'center';
  const textColor = customOptions?.textColor || '#1B3022';

  ctx.save();
  ctx.font = `${fontStyle} ${fontWeight} ${fontSize}px ${fontFamily}, -apple-system, sans-serif`;
  ctx.fillStyle = textColor;
  ctx.textBaseline = 'top';

  const lines = getWrappedLines(ctx, text, boxWidth);
  const totalBlockHeight = lines.length * lineHeight;
  const startY = boxY + Math.max(0, (boxHeight - totalBlockHeight) / 2);

  lines.forEach((line, i) => {
    const lineY = startY + i * lineHeight;
    if (textAlign === 'center') {
      ctx.textAlign = 'center';
      ctx.fillText(line, centerX, lineY);
    } else if (textAlign === 'right') {
      ctx.textAlign = 'right';
      ctx.fillText(line, boxX + boxWidth, lineY);
    } else {
      ctx.textAlign = 'left';
      ctx.fillText(line, boxX, lineY);
    }
  });
  ctx.restore();
}

export async function downloadSingleQuotePng(quote: QuoteItem, index: number, customOpts?: any) {
  showSpinner('Rendering quote card...');
  try {
    const img = await ensureTemplateLoaded();
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 1024;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable');

    drawQuoteCard(ctx, img, quote, customOpts);

    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'));
    if (!blob) throw new Error('Failed to generate PNG blob.');

    const webinar = get(activeWebinar);
    const epNum = webinar?.episode_number || '01';
    const cleanTitle = (webinar?.title || 'Quote').replace(/[^a-zA-Z0-9]/g, '_').substring(0, 20);
    const filename = `MRG1010_EP${epNum}_Quote_${index + 1}_${cleanTitle}.png`;

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    showToast('success', 'Download Complete', `Saved ${filename}`);
  } catch (err: any) {
    showToast('error', 'Download Failed', err.message);
  } finally {
    hideSpinner();
  }
}

export async function downloadBatchQuotesZip(quotes: QuoteItem[]) {
  const selected = get(selectedQuoteIndices);
  if (selected.size === 0) {
    showToast('warning', 'No Quotes Selected', 'Please select at least one quote to download.');
    return;
  }

  showSpinner(`Rendering ${selected.size} quote cards...`);
  try {
    const img = await ensureTemplateLoaded();
    const zip = new JSZip();
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 1024;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable');

    const webinar = get(activeWebinar);
    const epNum = webinar?.episode_number || '01';
    const cleanTitle = (webinar?.title || 'Webinar').replace(/[^a-zA-Z0-9]/g, '_').substring(0, 20);

    const sortedIndices = Array.from(selected).sort((a, b) => a - b);
    for (const idx of sortedIndices) {
      const q = quotes[idx];
      if (!q) continue;

      ctx.clearRect(0, 0, 1024, 1024);
      drawQuoteCard(ctx, img, q);

      const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'));
      if (blob) {
        zip.file(`MRG1010_EP${epNum}_Quote_${idx + 1}_${cleanTitle}.png`, blob);
      }
    }

    showSpinner('Creating ZIP archive...');
    const zipBlob = await zip.generateAsync({ type: 'blob' });
    const url = URL.createObjectURL(zipBlob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `MRG1010_EP${epNum}_Quotes_Bundle.zip`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    showToast('success', 'ZIP Export Complete', `Downloaded ${selected.size} quote cards.`);
  } catch (err: any) {
    showToast('error', 'ZIP Failed', err.message);
  } finally {
    hideSpinner();
  }
}

export interface QuoteStylePreset {
  id: string;
  name: string;
  icon: string;
  description: string;
  fontSize: number;
  lineHeight: number;
  textAlign: 'left' | 'center' | 'right';
  fontWeight: string;
  fontStyle: string;
  fontFamily: string;
}

export const QUOTE_PRESETS: QuoteStylePreset[] = [
  {
    id: 'default-clean',
    name: 'Classic Luxury',
    icon: 'ti-layout-grid',
    description: 'Balanced Montserrat for standard quotes',
    fontSize: 34,
    lineHeight: 1.45,
    textAlign: 'center',
    fontWeight: '500',
    fontStyle: 'normal',
    fontFamily: 'Montserrat'
  },
  {
    id: 'bold-impact',
    name: 'Bold Statement',
    icon: 'ti-flame',
    description: 'Semi-bold high emphasis quote',
    fontSize: 38,
    lineHeight: 1.38,
    textAlign: 'center',
    fontWeight: '700',
    fontStyle: 'normal',
    fontFamily: 'Montserrat'
  },
  {
    id: 'editorial-serif',
    name: 'Editorial Serif',
    icon: 'ti-bookmark',
    description: 'Elegant Playfair Display for scripture & deep wisdom',
    fontSize: 32,
    lineHeight: 1.5,
    textAlign: 'center',
    fontWeight: '600',
    fontStyle: 'normal',
    fontFamily: 'Playfair Display'
  },
  {
    id: 'minimal-modern',
    name: 'Modern Sans',
    icon: 'ti-typography',
    description: 'Clean Inter style for modern sleek readability',
    fontSize: 32,
    lineHeight: 1.42,
    textAlign: 'center',
    fontWeight: '500',
    fontStyle: 'normal',
    fontFamily: 'Inter'
  },
  {
    id: 'compact-wisdom',
    name: 'Compact Wisdom',
    icon: 'ti-notes',
    description: 'Optimized for long 3-4 sentence quotes',
    fontSize: 27,
    lineHeight: 1.38,
    textAlign: 'center',
    fontWeight: '500',
    fontStyle: 'normal',
    fontFamily: 'Montserrat'
  }
];

export async function copyQuoteImageToClipboard(quote: QuoteItem, customOpts?: any): Promise<boolean> {
  try {
    const img = await ensureTemplateLoaded();
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 1024;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable');

    drawQuoteCard(ctx, img, quote, customOpts);

    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'));
    if (!blob) throw new Error('Failed to generate PNG blob.');

    if (navigator.clipboard && window.ClipboardItem) {
      const item = new ClipboardItem({ 'image/png': blob });
      await navigator.clipboard.write([item]);
      showToast('success', 'Copied to Clipboard', 'Quote graphic copied! Ready to paste anywhere.');
      return true;
    } else {
      throw new Error('Clipboard image copy not supported in this browser.');
    }
  } catch (err: any) {
    showToast('error', 'Clipboard Copy Failed', err.message || 'Could not copy image to clipboard.');
    return false;
  }
}

export function selectVerbatimQuotes(quotes: QuoteItem[]) {
  const next = new Set<number>();
  quotes.forEach((q, idx) => {
    if (q.verbatim) next.add(idx);
  });
  selectedQuoteIndices.set(next);
}

export async function copySelectedQuotesText(quotes: QuoteItem[]) {
  const selected = get(selectedQuoteIndices);
  if (selected.size === 0) {
    showToast('warning', 'No Quotes Selected', 'Select quotes first.');
    return;
  }
  const sorted = Array.from(selected).sort((a, b) => a - b);
  const text = sorted.map((idx) => {
    const q = quotes[idx];
    const quoteStr = q.custom_quote !== undefined ? q.custom_quote : q.quote;
    return `${idx + 1}. "${quoteStr}" (${q.verbatim ? 'Verbatim' : 'Paraphrased'} - ${q.start_time || ''})`;
  }).join('\n\n');

  try {
    await navigator.clipboard.writeText(text);
    showToast('success', 'Quotes Copied', `Copied ${selected.size} quote text snippets to clipboard.`);
  } catch {
    showToast('error', 'Copy Failed', 'Clipboard access denied.');
  }
}
