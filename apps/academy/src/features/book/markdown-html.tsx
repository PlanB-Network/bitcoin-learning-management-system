import { QRCodeSVG } from 'qrcode.react';
import { renderToStaticMarkup } from 'react-dom/server';
import ReactMarkdown from 'react-markdown';
import rehypeRaw from 'rehype-raw';
import remarkGfm from 'remark-gfm';

/**
 * The two things the book generator asks its caller for, made with what
 * the academy app already ships (no new package). Loaded only when the
 * book tab opens.
 *
 * Markdown: the tool used markdown-it `{ html, linkify, typographer }`;
 * here GitHub-flavoured markdown (autolinks, tables, task lists) with raw
 * HTML kept, through the app's react-markdown, rendered to a string.
 */
export const markdownToHtml = (markdown: string): string =>
  renderToStaticMarkup(
    <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeRaw]}>
      {markdown}
    </ReactMarkdown>,
  );

/** A QR code drawn in the page (the tool called api.qrserver.com). */
export const qrSvg = (url: string, size: number): string =>
  renderToStaticMarkup(
    <QRCodeSVG
      value={url}
      size={size}
      marginSize={1}
      style={{ display: 'block', margin: '0 auto 6px' }}
    />,
  );
