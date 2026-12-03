import { DomUtils, parseDocument } from 'htmlparser2';

export type LexicalNode = {
  type: string;
  version: number;
  children?: LexicalNode[];
  [key: string]: unknown;
};
export type ConvertedHtml = {
  body: {
    root: LexicalNode & { children: LexicalNode[]; direction: 'ltr'; format: ''; indent: 0 };
  };
  warnings: string[];
  unknownMarkup: string[];
};
type DomNode = ReturnType<typeof parseDocument>['children'][number];
export type ImageImporter = (url: string, alt: string) => Promise<number | null>;
const baseNode = { direction: 'ltr', format: '', indent: 0, version: 1 } as const;
const allowedContainers = new Set([
  'div',
  'section',
  'article',
  'main',
  'figure',
  'figcaption',
  'span',
  'html',
  'body',
]);
const removed = new Set([
  'script',
  'style',
  'form',
  'input',
  'button',
  'object',
  'template',
  'noscript',
  'head',
]);
function textNode(text: string, format = 0): LexicalNode {
  return { type: 'text', text, format, detail: 0, mode: 'normal', style: '', version: 1 };
}
function paragraph(children: LexicalNode[]): LexicalNode {
  return { type: 'paragraph', ...baseNode, children, textFormat: 0, textStyle: '' };
}
function safeLink(input: string, base: string): string | null {
  try {
    const url = new URL(input, base);
    return ['https:', 'http:', 'mailto:'].includes(url.protocol) && !url.username && !url.password
      ? url.href
      : null;
  } catch {
    return null;
  }
}

export async function convertLegacyHtml(
  html: string,
  baseUrl: string,
  importImage: ImageImporter,
): Promise<ConvertedHtml> {
  const warnings: string[] = [];
  const unknownMarkup: string[] = [];
  const document = parseDocument(html, { decodeEntities: true });
  async function convert(node: DomNode, format = 0): Promise<LexicalNode[]> {
    if (node.type === 'text') return node.data ? [textNode(node.data, format)] : [];
    if (!('attribs' in node))
      return 'children' in node ? convertChildren(node.children, format) : [];
    const tag = node.name;
    if (removed.has(tag)) {
      warnings.push(`Removed unsafe or non-content element <${tag}>`);
      unknownMarkup.push(DomUtils.getOuterHTML(node));
      return [];
    }
    if (tag === 'img') {
      const url = safeLink(node.attribs.src ?? '', baseUrl);
      const alt = node.attribs.alt ?? '';
      if (!url || !url.startsWith('http')) {
        warnings.push('Image has no safe HTTP source');
        unknownMarkup.push(DomUtils.getOuterHTML(node));
        return alt ? [paragraph([textNode(alt)])] : [];
      }
      const id = await importImage(url, alt);
      if (id !== null)
        return [{ type: 'upload', version: 3, relationTo: 'media', value: id, fields: { alt } }];
      warnings.push(`Image requires review: ${url}`);
      unknownMarkup.push(DomUtils.getOuterHTML(node));
      return [paragraph([textNode(alt || new URL(url).pathname)])];
    }
    if (tag === 'iframe' || tag === 'video' || tag === 'audio' || tag === 'embed') {
      const source =
        node.attribs.src ||
        DomUtils.findOne((child) => child.name === 'source', node.children)?.attribs.src;
      const url = source ? safeLink(source, baseUrl) : null;
      warnings.push(`Embed retained as an explicit link for privacy review: ${source ?? tag}`);
      unknownMarkup.push(DomUtils.getOuterHTML(node));
      return url
        ? [
            paragraph([
              {
                type: 'link',
                ...baseNode,
                children: [textNode(node.attribs.title || url)],
                fields: { linkType: 'custom', url, newTab: true },
              },
            ]),
          ]
        : [];
    }
    if (tag === 'br') return [{ type: 'linebreak', version: 1 }];
    if (tag === 'hr') return [{ type: 'horizontalrule', version: 1 }];
    const formats: Record<string, number> = {
      strong: 1,
      b: 1,
      em: 2,
      i: 2,
      s: 4,
      del: 4,
      u: 8,
      code: 16,
      sub: 32,
      sup: 64,
    };
    const children = await convertChildren(node.children, format | (formats[tag] ?? 0));
    if (formats[tag]) return children;
    if (/^h[1-6]$/u.test(tag)) return [{ type: 'heading', ...baseNode, tag, children }];
    if (tag === 'p') return [paragraph(children)];
    if (tag === 'blockquote') return [{ type: 'quote', ...baseNode, children }];
    if (tag === 'ul' || tag === 'ol')
      return [
        {
          type: 'list',
          ...baseNode,
          tag,
          listType: tag === 'ol' ? 'number' : 'bullet',
          start: Number(node.attribs.start) || 1,
          children,
        },
      ];
    if (tag === 'li') return [{ type: 'listitem', ...baseNode, value: 1, children }];
    if (tag === 'a') {
      const url = safeLink(node.attribs.href ?? '', baseUrl);
      return url
        ? [
            {
              type: 'link',
              ...baseNode,
              children,
              fields: { linkType: 'custom', url, newTab: true },
            },
          ]
        : children;
    }
    if (!allowedContainers.has(tag)) {
      warnings.push(
        `Unknown markup <${tag}> retained in migration notes; readable children preserved`,
      );
      unknownMarkup.push(DomUtils.getOuterHTML(node));
    }
    return children;
  }
  async function convertChildren(children: DomNode[], format: number): Promise<LexicalNode[]> {
    const output: LexicalNode[] = [];
    for (const child of children) output.push(...(await convert(child, format)));
    return output;
  }
  const converted = await convertChildren(document.children, 0);
  const children: LexicalNode[] = [];
  let inline: LexicalNode[] = [];
  const flush = () => {
    if (inline.some((node) => node.type !== 'text' || String(node.text).trim()))
      children.push(paragraph(inline));
    inline = [];
  };
  for (const node of converted) {
    if (['text', 'link', 'linebreak'].includes(node.type)) inline.push(node);
    else {
      flush();
      children.push(node);
    }
  }
  flush();
  return { body: { root: { type: 'root', ...baseNode, children } }, warnings, unknownMarkup };
}
