/**
 * The browser side of the AI pack tab: copy a text, save it as a file.
 * Kept out of the component so it stays a view.
 */

/** The Clipboard API; rejects when the browser refuses (or has none: http). */
export const clipboardCopy = async (text: string): Promise<void> => {
  if (!navigator.clipboard?.writeText) throw new Error('no clipboard');
  await navigator.clipboard.writeText(text);
};

/** The selected text copied with the old command; false when it cannot. */
export const copySelection = (): boolean => {
  try {
    return document.execCommand('copy');
  } catch {
    return false;
  }
};

/** An element's text selected, for Ctrl+C. */
export const selectContents = (element: Element): void => {
  const selection = window.getSelection();
  if (!selection) return;
  const range = document.createRange();
  range.selectNodeContents(element);
  selection.removeAllRanges();
  selection.addRange(range);
};

/** A markdown file saved through a Blob link clicked once. */
export const downloadMarkdown = (filename: string, text: string): void => {
  const url = URL.createObjectURL(
    new Blob([text], { type: 'text/markdown;charset=utf-8' }),
  );
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
};
