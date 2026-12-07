/**
 * "Save as PDF" of Content-to-PDF (`PdfPreview.svelte` `openPrintWindow`,
 * commit 39385a9): the pages already cut by the paginator go into a new
 * window with the tool's print CSS (A4, no margin, one sheet per page) and
 * a waiting screen, and the browser's print dialog opens on them. The PDF
 * holds exactly the pages shown.
 */
import { bookCss } from './cover.ts';
import { PROGRESS_CSS } from './progress.ts';
import { escapeHtml } from './utils.ts';

export interface PrintText {
  preparing: string;
  hint: string;
  /** The stage line under the bar: "Images {done} / {total}". */
  images?: string;
}

const PRINT_CSS = `
  @page { size: A4; margin: 0; }
  @media screen {
    body > *:not(.print-overlay) { display: none !important; }
    .print-overlay {
      display: flex !important;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      min-height: 100vh;
      background: #0a0a0a;
      color: #e4e4e7;
      font-family: 'IBM Plex Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      text-align: center;
      padding: 40px;
    }
    .print-overlay .logo {
      height: 56px; margin-bottom: 24px;
      display: flex; align-items: center; justify-content: center;
    }
    .print-overlay .logo img { height: 40px; width: auto; }
    .print-overlay h1 { font-size: 20px; font-weight: 700; margin: 0 0 8px; color: #fafafa; }
    .print-overlay p { font-size: 14px; color: #a1a1aa; margin: 0 0 32px; }
    .print-overlay .mark { width: 48px; height: 48px; }
    .print-overlay .lv-track { background: color-mix(in srgb, var(--lv-accent) 22%, #0a0a0a); }
    .print-overlay .lv-step { margin-top: 12px; color: #a1a1aa; }
    .print-overlay .hint { margin-top: 32px; font-size: 12px; color: #52525b; }
  }
  @media print {
    .print-overlay { display: none !important; }
    body {
      display: block !important;
      background: white !important;
      padding: 0 !important;
      margin: 0 !important;
    }
    .pdf-page {
      width: 210mm;
      height: 297mm;
      padding: 15mm 20mm 20mm 20mm;
      box-sizing: border-box;
    }
  }
`;

/** The print document: the given pages, one A4 sheet each. */
export function printDocument(options: {
  title: string;
  lang: string;
  pages: readonly Element[];
  /** URL of the logo for the dark waiting screen. */
  logo: string;
  /** URL of the LMS loading mark shown while the print dialog prepares. */
  loadingMark: string;
  text: PrintText;
  /** The progress bar's colour; with it, the bar follows the images. */
  accent?: string;
}): string {
  const { title, lang, pages, logo, loadingMark, text, accent } = options;
  const sheets = pages
    .map((page) => `<div class="pdf-page-wrapper">${page.outerHTML}</div>`)
    .join('\n');

  return `<!DOCTYPE html>
<html lang="${escapeHtml(lang)}">
<head>
  <meta charset="UTF-8">
  <title>${escapeHtml(title)}</title>
  <style>${bookCss()}</style>
  <style>${PRINT_CSS}</style>
  ${accent ? `<style>${PROGRESS_CSS}</style>` : ''}
</head>
<body>
  <div class="print-overlay">
    <div class="logo"><img src="${escapeHtml(logo)}" alt="" /></div>
    <h1>${escapeHtml(title)}</h1>
    <p>${escapeHtml(text.preparing)}</p>
    ${
      accent
        ? `<div class="lv-track" style="--lv-accent:${escapeHtml(accent)}" role="progressbar" aria-valuemin="0" aria-valuemax="100"><div class="lv-fill"></div></div><p class="lv-step"></p>`
        : `<img class="mark" src="${escapeHtml(loadingMark)}" alt="" />`
    }
    <div class="hint">${escapeHtml(text.hint)}</div>
  </div>
${sheets}
${accent ? imageProgressScript(text.images ?? '{done} / {total}') : ''}
</body>
</html>`;
}

/**
 * Opens the print document and the print dialog, as the tool did. Returns
 * false when the browser blocked the window: the caller then prints from
 * a hidden frame of the same page instead.
 */
export function openPrintWindow(html: string, win: Window = window): boolean {
  const printWindow = win.open('', '_blank');
  if (!printWindow) return printInFrame(html, win.document);

  printWindow.document.write(html);
  printWindow.document.close();
  printWindow.onload = () => {
    setTimeout(() => {
      printWindow.print();
      printWindow.close();
    }, 500);
  };
  return true;
}

function printInFrame(html: string, doc: Document): boolean {
  const frame = doc.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  frame.style.cssText =
    'position:fixed;right:0;bottom:0;width:0;height:0;border:0;';
  doc.body.appendChild(frame);
  const frameWindow = frame.contentWindow;
  if (!frameWindow) {
    frame.remove();
    return false;
  }
  frameWindow.document.write(html);
  frameWindow.document.close();
  frameWindow.onload = () => {
    setTimeout(() => {
      frameWindow.focus();
      frameWindow.print();
      setTimeout(() => frame.remove(), 1000);
    }, 500);
  };
  return true;
}

/**
 * In the print window: the bar follows the images of the pages as they
 * load (the dialog opens once they all have), never going back.
 */
const imageProgressScript = (template: string) => `<script>
(function () {
  // The book's images, not the logo repeated in every footer.
  var imgs = Array.prototype.slice
    .call(document.querySelectorAll('.pdf-page-wrapper img'))
    .filter(function (i) { return !i.closest('.pdf-footer-clone'); });
  var total = imgs.length, shown = 0, t = ${JSON.stringify(template).replace(/</g, '\\u003c')};
  var fill = document.querySelector('.print-overlay .lv-fill');
  var bar = document.querySelector('.print-overlay .lv-track');
  var line = document.querySelector('.print-overlay .lv-step');
  function update(all) {
    var n = all ? total : imgs.filter(function (i) { return i.complete; }).length;
    if (n < shown) n = shown;
    shown = n;
    var pct = total ? Math.round((n / total) * 100) : 100;
    fill.style.width = pct + '%';
    bar.setAttribute('aria-valuenow', String(pct));
    line.textContent = t.replace('{done}', n).replace('{total}', total);
  }
  imgs.forEach(function (i) {
    i.addEventListener('load', function () { update(false); });
    i.addEventListener('error', function () { update(false); });
  });
  update(false);
  window.addEventListener('load', function () { update(true); });
})();
</script>`;
