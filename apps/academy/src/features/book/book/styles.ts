/**
 * The book's CSS, ported from Content-to-PDF (`src/lib/templates/styles.ts`,
 * commit 39385a9) unchanged, except that the page-level rule can target
 * another root than `body` (the book lives in a shadow root in the LMS).
 * Do not restyle here: the book must stay the tool's book.
 */

export const ORANGE = '#FF5C00';

// biome-ignore format: ported CSS, kept as in the tool
export function getSharedCss(root = 'body'): string {
  return `
    @page {
      size: A4;
      margin: 15mm 20mm 25mm 20mm;
    }
    * { box-sizing: border-box; }
    ${root} {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
      line-height: 1.3;
      color: #1a1a1a;
      margin: 0;
      padding: 0;
      background: white;
      font-size: 11pt;
      orphans: 3;
      widows: 3;
    }

    /* ============ Cover page ============ */
    .cover-page {
      page-break-after: always;
      min-height: 100vh;
      display: flex;
      flex-direction: column;
      justify-content: flex-start;
      padding: 40px 20px 30px 20px;
    }
    .cover-top { }
    .cover-title {
      font-size: 32pt;
      font-weight: 800;
      color: #1a1a1a;
      margin: 0 0 8px 0;
      line-height: 1.15;
    }
    .cover-code {
      font-size: 16pt;
      color: #666;
      margin: 0 0 6px 0;
      letter-spacing: 1px;
    }
    .cover-subtitle {
      font-size: 18pt;
      color: ${ORANGE};
      font-weight: 600;
      margin: 0 0 6px 0;
    }
    .cover-meta {
      font-size: 11pt;
      color: #888;
      margin: 0 0 24px 0;
    }
    .cover-goal {
      border-left: 4px solid ${ORANGE};
      padding: 12px 16px;
      background: #fef7f2;
      margin: 16px 0;
      font-size: 11pt;
      color: #333;
    }
    .cover-goal-label {
      font-weight: 700;
      color: ${ORANGE};
      text-transform: uppercase;
      font-size: 9pt;
      letter-spacing: 0.5px;
      margin-bottom: 4px;
    }
    .cover-objectives {
      margin: 20px 0;
    }
    .cover-objectives-label {
      font-size: 12pt;
      font-weight: 700;
      color: ${ORANGE};
      text-transform: uppercase;
      letter-spacing: 1px;
      margin-bottom: 8px;
      padding-bottom: 6px;
      border-bottom: 2px solid ${ORANGE};
    }
    .cover-objectives-title {
      font-weight: 600;
      margin: 8px 0;
      font-size: 10pt;
    }

    /* ============ Instructor section ============ */
    .instructor-section {
      margin-bottom: 28px;
    }
    .instructor-logo-wrap {
      text-align: center;
      margin-bottom: 12px;
    }
    .instructor-logo {
      max-height: 60px;
      max-width: 180px;
      object-fit: contain;
      display: inline-block;
    }
    .instructor-logo-svg {
      height: 50px;
      width: auto;
      display: inline-block;
    }
    .instructor-divider {
      border: none;
      border-top: 1.5px dashed #999;
      margin: 12px 0;
    }
    .instructor-name-line {
      font-size: 11pt;
      font-weight: 600;
      color: #1a1a1a;
    }
    .instructor-source {
      font-size: 9pt;
      color: #888;
      margin-top: 4px;
    }

    /* ============ Table of Contents ============ */
    .toc-end { page-break-after: always; height: 0; margin: 0; padding: 0; }
    .toc-heading {
      font-size: 14pt;
      font-weight: 700;
      color: ${ORANGE};
      text-transform: uppercase;
      letter-spacing: 1px;
      margin-bottom: 20px;
      padding-bottom: 8px;
      border-bottom: 2px solid ${ORANGE};
    }
    .toc-part {
      font-size: 11pt;
      font-weight: 700;
      text-transform: uppercase;
      color: #333;
      margin: 16px 0 6px 0;
      padding: 4px 0;
    }
    .toc-chapter {
      font-size: 10pt;
      color: #555;
      margin: 4px 0 4px 20px;
    }
    .toc-chapter a {
      color: #555;
      text-decoration: none;
    }
    .toc-chapter a:hover { color: ${ORANGE}; }

    /* ============ Part headers ============ */
    .part-header {
      margin-top: 20px;
      margin-bottom: 10px;
      page-break-after: avoid;
    }
    .part-label {
      font-size: 9pt;
      text-transform: uppercase;
      letter-spacing: 1.5px;
      color: ${ORANGE};
      font-weight: 700;
      margin-bottom: 4px;
    }
    .part-title {
      font-size: 22pt;
      font-weight: 800;
      color: #1a1a1a;
      text-transform: uppercase;
      padding-bottom: 10px;
      border-bottom: 3px solid ${ORANGE};
      margin: 0;
    }

    /* ============ Chapter headers ============ */
    .chapter-header {
      page-break-before: always;
      margin-top: 40px;
      margin-bottom: 20px;
      page-break-after: avoid;
    }
    .part-header + .chapter-header {
      page-break-before: avoid;
      margin-top: 24px;
    }
    .chapter-part-name {
      font-size: 9pt;
      color: #999;
      text-transform: uppercase;
      letter-spacing: 1px;
      margin-bottom: 2px;
    }
    .chapter-number {
      font-size: 10pt;
      color: ${ORANGE};
      font-weight: 600;
      margin-bottom: 6px;
    }
    .chapter-title {
      font-size: 24pt;
      font-weight: 800;
      color: #1a1a1a;
      margin: 0;
      line-height: 1.2;
    }

    /* ============ Content ============ */
    h1, h2, h3, h4, h5, h6 {
      page-break-after: avoid;
      break-after: avoid;
      page-break-inside: avoid;
    }
    h3 {
      font-size: 13pt;
      font-weight: 700;
      color: #2c3e50;
      margin-top: 22px;
      margin-bottom: 8px;
    }
    h4 {
      font-size: 11pt;
      font-weight: 700;
      color: #34495e;
      margin-top: 16px;
      margin-bottom: 6px;
    }
    p {
      margin: 8px 0;
      text-align: justify;
    }
    a { color: ${ORANGE}; text-decoration: none; }
    strong { font-weight: 700; }

    img {
      max-width: 80%;
      max-height: 450px;
      height: auto;
      display: block;
      margin: 14px auto;
      page-break-inside: avoid;
      break-inside: avoid;
    }
    p:has(> img) {
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .img-wrap {
      break-inside: avoid;
      page-break-inside: avoid;
      text-align: center;
    }
    blockquote {
      border-left: 4px solid ${ORANGE};
      padding: 10px 16px;
      margin: 14px 0;
      background: #fef7f2;
      color: #444;
      font-style: italic;
      page-break-inside: avoid;
      break-inside: avoid;
    }
    blockquote p { margin: 4px 0; }
    code {
      background: #f4f4f4;
      padding: 1px 5px;
      border-radius: 3px;
      font-family: 'Courier New', monospace;
      font-size: 9.5pt;
    }
    pre {
      background: #f4f4f4;
      padding: 12px 16px;
      border-radius: 5px;
      overflow-x: auto;
      page-break-inside: avoid;
      break-inside: avoid;
      font-size: 9pt;
      line-height: 1.5;
    }
    pre code { background: none; padding: 0; }
    ul, ol {
      margin: 10px 0;
      padding-left: 24px;
    }
    li {
      margin: 3px 0;
      page-break-inside: avoid;
      break-inside: avoid;
    }

    table {
      border-collapse: collapse;
      width: 100%;
      margin: 14px 0;
      page-break-inside: avoid;
      break-inside: avoid;
      font-size: 9.5pt;
    }
    thead { background: #f2f2f2; }
    th, td {
      border: 1px solid #ddd;
      padding: 8px 10px;
      text-align: left;
      vertical-align: top;
    }
    th { font-weight: 700; background: #f2f2f2; }
    tr:nth-child(even) { background: #fafafa; }

    /* ============ Resource cards (full course mode) ============ */
    .resource-card {
      display: flex;
      align-items: center;
      gap: 16px;
      border: 1.5px solid #e5e5e5;
      border-left: 4px solid ${ORANGE};
      border-radius: 6px;
      padding: 12px 16px;
      margin: 14px 0;
      page-break-inside: avoid;
      break-inside: avoid;
      background: #fefefe;
    }
    .resource-card-body {
      flex: 1;
      display: flex;
      align-items: center;
      gap: 14px;
      min-width: 0;
    }
    .resource-card-thumb {
      width: 100px;
      height: 56px;
      max-width: 100px;
      max-height: 56px;
      object-fit: cover;
      border-radius: 4px;
      flex-shrink: 0;
      margin: 0;
    }
    .resource-card-info {
      flex: 1;
      min-width: 0;
    }
    .resource-card-type {
      font-size: 7pt;
      font-weight: 700;
      letter-spacing: 1px;
      color: ${ORANGE};
      margin-bottom: 2px;
    }
    .resource-card-title {
      font-size: 10pt;
      font-weight: 600;
      color: #1a1a1a;
      line-height: 1.3;
    }
    .resource-card-desc {
      font-size: 7.5pt;
      color: #666;
      line-height: 1.35;
      margin-top: 2px;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }
    .resource-card-qr {
      flex-shrink: 0;
      text-align: center;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 3px;
    }
    .resource-card-qr img {
      width: 70px;
      height: 70px;
      max-width: 70px;
      margin: 0;
    }
    .resource-card-qr a img {
      display: block;
    }
    .resource-card-url {
      font-size: 7pt;
      color: ${ORANGE};
      text-decoration: none;
      font-weight: 600;
    }

    /* ============ Tutorial cards (enriched) ============ */
    .tutorial-card {
      display: flex;
      align-items: center;
      gap: 16px;
      border: 1.5px solid #e5e5e5;
      border-left: 4px solid ${ORANGE};
      border-radius: 6px;
      padding: 12px 16px;
      margin: 14px 0;
      page-break-inside: avoid;
      break-inside: avoid;
      background: #fefefe;
    }
    .tutorial-card-body {
      flex: 1;
      display: flex;
      align-items: center;
      gap: 14px;
      min-width: 0;
    }
    .tutorial-card-logo {
      width: 48px;
      height: 48px;
      max-width: 48px;
      max-height: 48px;
      object-fit: contain;
      border-radius: 6px;
      flex-shrink: 0;
      margin: 0;
      background: #f5f5f5;
    }
    .tutorial-card-info {
      flex: 1;
      min-width: 0;
    }
    .tutorial-card-type {
      font-size: 7pt;
      font-weight: 700;
      letter-spacing: 1px;
      color: ${ORANGE};
      margin-bottom: 1px;
    }
    .tutorial-card-title {
      font-size: 10pt;
      font-weight: 600;
      color: #1a1a1a;
      margin-bottom: 2px;
      line-height: 1.3;
    }
    .tutorial-card-desc {
      font-size: 7.5pt;
      color: #666;
      line-height: 1.35;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }
    .tutorial-card-right {
      flex-shrink: 0;
      text-align: center;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 4px;
    }
    .tutorial-card-right img {
      width: 60px;
      height: 60px;
      max-width: 60px;
      margin: 0;
    }
    .tutorial-card-right a img {
      display: block;
    }
    .tutorial-card-url {
      font-size: 7pt;
      color: ${ORANGE};
      text-decoration: none;
      font-weight: 600;
    }

    /* ============ Task list checkboxes ============ */
    li.task-list-item {
      list-style: none;
      margin-left: -1.2em;
    }
    li.task-list-item input[type="checkbox"] {
      margin-right: 6px;
      transform: scale(1.15);
      vertical-align: middle;
    }

    /* ============ Teacher notes (Ready to Teach) ============ */
    .teacher-notes {
      border: 1.5px solid #d4d4d4;
      border-radius: 6px;
      min-height: 360px;
      padding: 10px 14px;
      margin: 6px 0 14px 0;
      background:
        repeating-linear-gradient(
          to bottom,
          transparent,
          transparent 23px,
          #e8e8e8 23px,
          #e8e8e8 24px
        );
      background-position: 0 10px;
    }

    /* ============ Quiz styling ============ */
    .quiz-header-box {
      background: ${ORANGE};
      color: white;
      padding: 12px 20px;
      border-radius: 6px;
      margin-bottom: 24px;
      font-size: 14pt;
      font-weight: 700;
    }
    .question-block {
      margin-bottom: 28px;
      page-break-inside: avoid;
    }
    .question-number {
      font-weight: 700;
      color: ${ORANGE};
      font-size: 10pt;
      margin-bottom: 4px;
    }
    .question-text {
      font-weight: 600;
      font-size: 11pt;
      margin-bottom: 10px;
      color: #1a1a1a;
    }
    .choice {
      display: flex;
      align-items: flex-start;
      gap: 8px;
      margin: 6px 0;
      padding: 6px 10px;
      border-radius: 4px;
    }
    .choice-letter {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 22px;
      height: 22px;
      min-width: 22px;
      border-radius: 50%;
      background: #f0f0f0;
      font-weight: 700;
      font-size: 9pt;
      color: #555;
    }
    .choice-text { font-size: 10pt; color: #333; padding-top: 2px; }

    /* ============ Answer key ============ */
    .answer-key { page-break-before: always; }
    .answer-key-title {
      font-size: 16pt;
      font-weight: 700;
      color: ${ORANGE};
      margin-bottom: 20px;
      padding-bottom: 8px;
      border-bottom: 2px solid ${ORANGE};
    }
    .answer-item {
      margin-bottom: 16px;
      padding-bottom: 12px;
      border-bottom: 1px solid #eee;
      page-break-inside: avoid;
    }
    .answer-item-header {
      font-weight: 700;
      color: #333;
      font-size: 10pt;
    }
    .answer-correct {
      color: ${ORANGE};
      font-weight: 700;
    }
    .answer-explanation {
      font-size: 9.5pt;
      color: #666;
      margin-top: 4px;
    }

    /* ============ Final page ============ */
    .final-page {
      page-break-before: always;
      min-height: 100vh;
      display: flex;
      flex-direction: column;
      justify-content: center;
      padding: 40px 20px 30px 20px;
      gap: 24px;
    }
    .final-header {
      text-align: center;
    }
    .final-header-rule {
      width: 60px;
      height: 3px;
      background: ${ORANGE};
      margin: 0 auto 16px auto;
    }
    .final-header h2 {
      font-size: 20pt;
      font-weight: 800;
      color: #1a1a1a;
      margin: 0 0 6px 0;
    }
    .final-header p {
      font-size: 11pt;
      color: #666;
      margin: 0;
    }
    .final-review {
      display: flex;
      align-items: center;
      gap: 24px;
      border: 1.5px solid #e5e5e5;
      border-radius: 8px;
      padding: 20px 24px;
      page-break-inside: avoid;
    }
    .final-review-text {
      flex: 1;
    }
    .final-review-text p {
      font-size: 11pt;
      color: #333;
      margin: 0;
      line-height: 1.5;
    }
    .final-review-qr {
      text-align: center;
      flex-shrink: 0;
    }
    .final-review-qr img {
      width: 100px;
      height: 100px;
      max-width: 100px;
      margin: 0 auto 6px auto;
    }
    .final-url {
      color: #888;
      font-size: 7.5pt;
      word-break: break-all;
      max-width: 160px;
      margin: 0 auto;
    }
    .final-credits {
      border-top: 2px solid ${ORANGE};
      padding-top: 12px;
    }
    .final-credits-heading {
      font-size: 11pt;
      font-weight: 700;
      color: ${ORANGE};
      text-transform: uppercase;
      letter-spacing: 0.5px;
      margin-bottom: 10px;
    }
    .final-credit-row {
      display: flex;
      gap: 12px;
      padding: 4px 0;
      font-size: 9.5pt;
      border-bottom: 1px solid #f0f0f0;
    }
    .final-credit-row:last-child {
      border-bottom: none;
    }
    .final-credit-label {
      font-weight: 600;
      color: #555;
      min-width: 100px;
    }
    .final-credit-value {
      color: #333;
    }
    .final-contribute {
      background: #fef7f2;
      border-left: 3px solid ${ORANGE};
      padding: 12px 16px;
      border-radius: 0 6px 6px 0;
      display: flex;
      align-items: center;
      gap: 16px;
    }
    .final-contribute-text {
      flex: 1;
    }
    .final-contribute-text p {
      font-size: 9.5pt;
      color: #555;
      margin: 0;
      line-height: 1.5;
    }
    .final-contribute-link {
      margin-top: 4px !important;
    }
    .final-contribute-link a {
      color: ${ORANGE};
      font-size: 9pt;
    }
    .final-contribute-qr {
      text-align: center;
      flex-shrink: 0;
    }
    .final-contribute-qr img {
      width: 80px;
      height: 80px;
      max-width: 80px;
      margin: 0 auto 4px auto;
    }
    .final-cta {
      text-align: center;
      padding: 16px 0 0 0;
    }
    .final-cta p {
      font-size: 10pt;
      color: #555;
      margin: 4px 0;
    }
    .final-cta strong {
      color: ${ORANGE};
    }
    .final-cta-instructor {
      font-style: italic;
      font-size: 9pt !important;
      color: #888 !important;
      margin-top: 8px !important;
    }
    .final-logo {
      text-align: center;
      margin-top: auto;
      padding-top: 12px;
    }
    .final-logo .pdf-footer-logo {
      height: 18px;
      width: auto;
      opacity: 0.4;
    }

    /* ============ Objectives ============ */
    .objectives-list {
      list-style: none;
      padding: 0;
    }
    .objectives-list li {
      padding: 4px 0 4px 24px;
      position: relative;
      font-size: 10pt;
    }
    .objectives-list li::before {
      content: "\\2713";
      position: absolute;
      left: 0;
      color: ${ORANGE};
      font-weight: 700;
    }

    /* ============ Page footer ============ */
    .pdf-footer {
      display: none;
    }
    .pdf-footer-top {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      margin-bottom: 2px;
    }
    .pdf-footer-course {
      font-size: 7pt;
      color: #aaa;
      letter-spacing: 0.3px;
    }
    .pdf-footer-right {
      display: flex;
      align-items: baseline;
      gap: 4px;
      font-size: 7pt;
      color: #aaa;
    }
    .pdf-footer-chapter {
      color: #aaa;
    }
    .pdf-footer-sep {
      color: #ccc;
    }
    .pdf-footer-page {
      color: #999;
      font-weight: 600;
    }
    .pdf-footer-logos {
      text-align: center;
    }
    .pdf-footer-logo {
      display: inline-block;
      vertical-align: middle;
      height: 12px;
      width: 65px;
      opacity: 0.5;
    }
    .pdf-footer-corporate {
      display: inline-block;
      vertical-align: middle;
      height: 16px;
      width: auto;
      max-width: 80px;
      object-fit: contain;
      opacity: 0.6;
      margin-left: 6px;
    }

    /* ============ Print (paginated output) ============ */
    @media print {
      body {
        -webkit-print-color-adjust: exact;
        print-color-adjust: exact;
      }
      /* Fixed footer for non-paginated print (openPrintWindow).
         In paginated mode, the script removes .pdf-footer from the DOM
         so this rule is inert; the .pdf-footer-clone rules below apply instead. */
      .pdf-footer {
        display: block !important;
        position: fixed;
        bottom: 0;
        left: 0;
        right: 0;
        padding-top: 1mm;
        border-top: 1pt solid #ccc;
      }
      /* Each wrapper = one printed page */
      .pdf-page-wrapper { page-break-after: always; break-after: page; }
      .pdf-page-wrapper:last-child { page-break-after: auto; break-after: auto; }
      .pdf-page-wrapper::after { display: none; }
      .pdf-page { position: relative; overflow: hidden; }
      /* Disable per-element breaks inside paginated pages */
      .pdf-page .cover-page { page-break-after: auto; min-height: auto; }
      .pdf-page .toc-end { page-break-after: auto; }
      .pdf-page .chapter-header { page-break-before: auto; }
      .pdf-page .part-header + .chapter-header { page-break-before: auto; }
      .pdf-page .final-page { page-break-before: auto; min-height: auto; }
      .pdf-page .answer-key { page-break-before: auto; }
      /* Footer clones */
      .pdf-footer-clone {
        display: block !important;
        position: absolute;
        bottom: 3mm;
        left: 20mm;
        right: 20mm;
        padding-top: 1mm;
        border-top: 1pt solid #ccc;
        font-size: 7pt;
        color: #aaa;
      }
      .pdf-footer-clone .pdf-footer-logo { height: 10px; width: 54px; }
      .pdf-footer-clone .pdf-footer-corporate { height: 12px; }
    }
  `;
}
