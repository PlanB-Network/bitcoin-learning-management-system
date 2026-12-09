/**
 * Remark plugin: drop HTML comments from the markdown tree.
 *
 * Without it a comment is printed as text (`<!-- ... -->`), because raw HTML
 * is escaped. A comment is never meant to be read: it is how a tool leaves a
 * marker in a chapter that an LMS not knowing the tool must ignore.
 * Only whole comments are dropped; any other raw HTML is left as it is.
 */

interface MarkdownNode {
  type: string;
  value?: string;
  children?: MarkdownNode[];
}

const HTML_COMMENT = /^\s*<!--[\s\S]*?-->\s*$/;

export const isHtmlComment = (node: MarkdownNode): boolean =>
  node.type === 'html' && HTML_COMMENT.test(node.value ?? '');

const dropComments = (node: MarkdownNode): void => {
  if (!node.children) return;

  node.children = node.children.filter((child) => !isHtmlComment(child));
  for (const child of node.children) {
    dropComments(child);
  }
};

export const remarkDropComments = () => (tree: MarkdownNode) => {
  dropComments(tree);
};
