/**
 * The self-issued certificate of the diploma in the browser: one A4
 * landscape page, in the brand's book-cover colours (`bookCover`): a dark
 * band with halos and the mark on the left, the learner's name, the course,
 * code, date and score on white, and a small line saying it is generated in
 * the browser and not verified.
 *
 * Sizes are CSS pixels of an A4 landscape sheet (1123 × 794 = 297 × 210 mm
 * at 96 dpi): the screen scales the same page down (`--cert-scale`), the
 * print document lays it out 1:1. This is the printable document, not UI:
 * plain HTML strings, no React. The page shows the same document in a
 * shadow root of its own (`showCertificate`, so its CSS and the app's never
 * meet) and prints it from a hidden frame (`printCertificate`); the static
 * harness writes the print document.
 */
import { escapeHtml, formatCourseCode } from '../book/book/utils.ts';
import type { CertificateText } from './text.ts';

export const CERT_WIDTH = 1123;
export const CERT_HEIGHT = 794;

export interface CertificateStyle {
  background: string;
  halo: string;
  accent: string;
  text: string;
  /** URL of the mark (drawn on the dark band). */
  mark: string;
}

export interface CertificateData {
  name: string;
  courseTitle: string;
  /** Course code, for example `btc101`. */
  courseCode: string;
  /** Language of the course (the document's `lang`). */
  lang: string;
  /** The certificate's words, in the course language (`certificateText`). */
  text: CertificateText;
  /** When the exam was passed, ms since epoch. */
  date: number;
  /** Percentage, rounded. */
  score: number;
  brand: {
    siteName: string;
    /** URL of the logo for light backgrounds. */
    logo: string;
    cover: CertificateStyle;
  };
}

export const CERTIFICATE_CSS = `
.cert-frame {
  width: calc(${CERT_WIDTH}px * var(--cert-scale, 1));
  height: calc(${CERT_HEIGHT}px * var(--cert-scale, 1));
  overflow: hidden; margin: 0 auto;
}
.cert {
  position: relative; width: ${CERT_WIDTH}px; height: ${CERT_HEIGHT}px;
  transform: scale(var(--cert-scale, 1)); transform-origin: 0 0;
  box-sizing: border-box; overflow: hidden; background: #ffffff; color: #141414;
  font-family: 'IBM Plex Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
  -webkit-print-color-adjust: exact; print-color-adjust: exact;
  display: grid; grid-template-columns: 300px 1fr;
}
.cert *, .cert *::before, .cert *::after { box-sizing: border-box; }
.cert-band {
  position: relative; overflow: hidden; background: var(--cert-bg); color: var(--cert-text);
  padding: 64px 48px; display: flex; flex-direction: column; justify-content: space-between;
}
.cert-halo { position: absolute; border-radius: 50%; pointer-events: none; }
.cert-halo-1 {
  width: 620px; height: 620px; left: -260px; top: -300px;
  background: radial-gradient(closest-side, color-mix(in srgb, var(--cert-halo) 50%, transparent), transparent);
}
.cert-halo-2 {
  width: 520px; height: 520px; right: -300px; bottom: -240px;
  background: radial-gradient(closest-side, color-mix(in srgb, var(--cert-halo) 28%, transparent), transparent);
}
.cert-band > :not(.cert-halo) { position: relative; }
.cert .cert-mark { height: 44px; width: auto; display: block; align-self: flex-start; }
.cert .cert-band-code {
  font-size: 15px; font-weight: 700; letter-spacing: 4px; text-transform: uppercase;
  color: var(--cert-accent); margin: 0 0 14px;
}
.cert .cert-band-rule { width: 56px; height: 4px; border-radius: 2px; background: var(--cert-accent); margin: 0 0 18px; }
.cert .cert-band-brand { font-size: 30px; font-weight: 800; letter-spacing: -0.5px; margin: 0; }
.cert-main { position: relative; padding: 64px 72px 52px; display: flex; flex-direction: column; }
.cert .cert-logo { position: absolute; right: 64px; top: 58px; height: 30px; width: auto; }
.cert .cert-heading {
  font-size: 15px; font-weight: 700; letter-spacing: 4px; text-transform: uppercase;
  color: var(--cert-accent); margin: 92px 0 34px;
}
.cert .cert-line { font-size: 19px; color: #4d4d4d; margin: 0; }
.cert .cert-name {
  font-size: 54px; line-height: 1.08; font-weight: 800; letter-spacing: -1px;
  margin: 14px 0 30px; color: #0d0d12; overflow-wrap: anywhere;
}
.cert .cert-course {
  font-size: 30px; line-height: 1.2; font-weight: 700; margin: 12px 0 0; color: #0d0d12;
}
.cert .cert-facts { display: flex; gap: 56px; margin-top: auto; padding-top: 28px; border-top: 1px solid #e3e3e3; }
.cert-fact { display: flex; flex-direction: column; gap: 6px; }
.cert .cert-fact-label { font-size: 12px; font-weight: 600; letter-spacing: 2px; text-transform: uppercase; color: #8a8a8a; }
.cert .cert-fact-value { font-size: 22px; font-weight: 700; color: #0d0d12; }
.cert .cert-fact-value.cert-score { color: var(--cert-accent); }
.cert .cert-unverified { font-size: 13px; color: #6b6b6b; margin: 22px 0 0; }
`;

const formatDate = (date: number, text: CertificateText): string => {
  try {
    return new Date(date).toLocaleDateString(text.dateLocale, {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  } catch {
    return new Date(date).toISOString().split('T')[0];
  }
};

const styleVars = (cover: CertificateStyle): string =>
  [
    `--cert-bg:${cover.background}`,
    `--cert-halo:${cover.halo}`,
    `--cert-accent:${cover.accent}`,
    `--cert-text:${cover.text}`,
  ]
    .map((v) => escapeHtml(v))
    .join(';');

/** The certificate's markup (the page itself; `CERTIFICATE_CSS` styles it). */
export const certificateHtml = (data: CertificateData): string => {
  const { text } = data;
  const code = formatCourseCode(data.courseCode);
  const { brand } = data;
  return `<div class="cert-frame"><article class="cert" lang="${escapeHtml(data.lang)}" style="${styleVars(brand.cover)}">
  <aside class="cert-band">
    <div class="cert-halo cert-halo-1"></div><div class="cert-halo cert-halo-2"></div>
    <img class="cert-mark" src="${escapeHtml(brand.cover.mark)}" alt="">
    <div>
      <p class="cert-band-code">${escapeHtml(code)}</p>
      <div class="cert-band-rule"></div>
      <p class="cert-band-brand">${escapeHtml(brand.siteName)}</p>
    </div>
  </aside>
  <section class="cert-main">
    <img class="cert-logo" src="${escapeHtml(brand.logo)}" alt="${escapeHtml(brand.siteName)}">
    <p class="cert-heading">${escapeHtml(text.heading)}</p>
    <p class="cert-line">${escapeHtml(text.awarded)}</p>
    <h1 class="cert-name">${escapeHtml(data.name)}</h1>
    <p class="cert-line">${escapeHtml(text.forCourse)}</p>
    <p class="cert-course">${escapeHtml(data.courseTitle)}</p>
    <div class="cert-facts">
      <div class="cert-fact"><span class="cert-fact-label">${escapeHtml(text.code)}</span><span class="cert-fact-value">${escapeHtml(code)}</span></div>
      <div class="cert-fact"><span class="cert-fact-label">${escapeHtml(text.date)}</span><span class="cert-fact-value">${escapeHtml(formatDate(data.date, text))}</span></div>
      <div class="cert-fact"><span class="cert-fact-label">${escapeHtml(text.score)}</span><span class="cert-fact-value cert-score">${escapeHtml(text.percent(data.score))}</span></div>
    </div>
    <p class="cert-unverified">${escapeHtml(text.unverified)}</p>
  </section>
</article></div>`;
};

/**
 * The print document: the certificate alone on one A4 landscape sheet, no
 * margin, no app chrome; it opens the print dialog once its images load.
 */
export const certificateDocument = (
  data: CertificateData,
  options: { autoPrint?: boolean } = {},
): string => {
  const { text } = data;
  return `<!DOCTYPE html>
<html lang="${escapeHtml(data.lang)}">
<head>
<meta charset="UTF-8">
<title>${escapeHtml(`${text.heading} — ${data.courseTitle} — ${data.name}`)}</title>
<style>
@page { size: A4 landscape; margin: 0; }
html, body { margin: 0; padding: 0; background: #ffffff; }
@media screen { body { background: #e9e9ec; padding: 24px 0; } }
@media print { html, body { width: 297mm; height: 210mm; overflow: hidden; } .cert-frame { page-break-after: avoid; break-after: avoid; } }
${CERTIFICATE_CSS}
</style>
</head>
<body>
${certificateHtml(data)}
${
  options.autoPrint
    ? `<script>
  (function () {
    var imgs = Array.prototype.slice.call(document.images);
    Promise.all(imgs.map(function (img) {
      return img.complete ? null : new Promise(function (r) { img.onload = img.onerror = r; });
    })).then(function () { setTimeout(function () { window.focus(); window.print(); }, 150); });
  })();
</script>`
    : ''
}
</body>
</html>`;
};

/**
 * The certificate on screen, as a document: drawn in a shadow root under
 * `host`, scaled by the `--cert-scale` the page sets on `host`. Returns a
 * function that empties it.
 */
export const showCertificate = (
  host: HTMLElement,
  data: CertificateData,
): (() => void) => {
  const root = host.shadowRoot ?? host.attachShadow({ mode: 'open' });
  root.innerHTML = `<style>:host { display: block; }\n${CERTIFICATE_CSS}\n.cert { box-shadow: 0 6px 24px rgba(0,0,0,.18); }</style>${certificateHtml(data)}`;
  return () => {
    root.innerHTML = '';
  };
};

/** Prints an HTML document from a hidden frame: only the document prints. */
export const printCertificate = (html: string): void => {
  const frame = document.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  frame.style.cssText =
    'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden';
  frame.srcdoc = html;
  frame.onload = () => {
    const win = frame.contentWindow;
    if (!win) return;
    const images = Array.from(win.document.images);
    Promise.all(
      images.map((img) =>
        img.complete
          ? null
          : new Promise((resolve) => {
              img.onload = img.onerror = resolve;
            }),
      ),
    ).then(() => {
      win.focus();
      win.print();
      setTimeout(() => frame.remove(), 60_000);
    });
  };
  document.body.appendChild(frame);
};
