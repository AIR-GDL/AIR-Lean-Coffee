/**
 * Client-side Markdown export for the wiki. Converts the sanitized topic HTML
 * to Markdown and packs pages into a ZIP with one folder per collection.
 */
import { strToU8, zipSync } from 'fflate';
import { isRichText } from '@/lib/richText';
import type { WikiCollection, WikiPage } from '@/types';

const BLOCK_SEPARATOR = '\n\n';

function inline(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) {
    return (node.textContent ?? '').replace(/([*_`[\]])/g, '\\$1');
  }
  if (!(node instanceof HTMLElement)) return '';
  const content = Array.from(node.childNodes).map(inline).join('');
  switch (node.tagName) {
    case 'STRONG':
    case 'B':
      return content.trim() ? `**${content}**` : '';
    case 'EM':
    case 'I':
      return content.trim() ? `_${content}_` : '';
    case 'U':
      return content;
    case 'S':
    case 'DEL':
      return content.trim() ? `~~${content}~~` : '';
    case 'CODE':
      return `\`${node.textContent ?? ''}\``;
    case 'A': {
      const href = node.getAttribute('href') ?? '';
      const text = content || href;
      return href && text !== href ? `[${text}](${href})` : `<${href || text}>`;
    }
    case 'BR':
      return '  \n';
    default:
      return content;
  }
}

function block(node: Node, depth = 0): string {
  if (node.nodeType === Node.TEXT_NODE) return (node.textContent ?? '').trim();
  if (!(node instanceof HTMLElement)) return '';
  const children = () =>
    Array.from(node.childNodes)
      .map((child) => block(child, depth))
      .filter(Boolean)
      .join(BLOCK_SEPARATOR);

  switch (node.tagName) {
    case 'H1':
    case 'H2':
    case 'H3':
    case 'H4':
      return `${'#'.repeat(Number(node.tagName[1]) + 1)} ${inline(node).trim()}`;
    case 'P':
      return inline(node).trim();
    case 'BLOCKQUOTE':
      return children()
        .split('\n')
        .map((line) => `> ${line}`)
        .join('\n');
    case 'PRE':
      return `\`\`\`\n${node.textContent ?? ''}\n\`\`\``;
    case 'HR':
      return '---';
    case 'UL':
    case 'OL': {
      const isOrdered = node.tagName === 'OL';
      return Array.from(node.children)
        .map((item, index) => {
          const marker = isOrdered ? `${index + 1}.` : '-';
          const indent = '  '.repeat(depth);
          const parts = Array.from(item.childNodes).map((child) =>
            child instanceof HTMLElement && (child.tagName === 'UL' || child.tagName === 'OL')
              ? `\n${block(child, depth + 1)}`
              : child instanceof HTMLElement && child.tagName === 'P'
                ? inline(child).trim()
                : inline(child),
          );
          return `${indent}${marker} ${parts.join('').trim()}`;
        })
        .join('\n');
    }
    default:
      return children();
  }
}

/** Converts stored topic HTML (or legacy plain text) to Markdown. */
export function htmlToMarkdown(value: string | null | undefined): string {
  if (!value?.trim()) return '';
  if (!isRichText(value)) return value.trim();
  const doc = new DOMParser().parseFromString(`<div>${value}</div>`, 'text/html');
  return block(doc.body.firstElementChild as HTMLElement)
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function slugify(value: string) {
  const slug = value
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60);
  return slug || 'untitled';
}

const yamlString = (value: string) => `"${value.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;

function formatMinutes(seconds: number) {
  if (seconds <= 0) return '—';
  const minutes = Math.max(1, Math.round(seconds / 60));
  return minutes >= 60 ? `${Math.floor(minutes / 60)} h ${minutes % 60} min` : `${minutes} min`;
}

/** A Markdown document for one wiki page, with YAML front matter. */
export function buildPageMarkdown(page: WikiPage, collection: WikiCollection | undefined, boardName: string) {
  const discussed = page.discussedAt ? page.discussedAt.slice(0, 10) : '';
  const frontMatter = [
    '---',
    `title: ${yamlString(page.title)}`,
    `board: ${yamlString(boardName)}`,
    `collection: ${yamlString(collection?.name ?? 'Unsorted')}`,
    `author: ${yamlString(page.author)}`,
    discussed && `discussed: ${discussed}`,
    `votes: ${page.votes}`,
    `discussion_minutes: ${Math.round(page.totalTimeDiscussed / 60)}`,
    page.links.length > 0 && `links:\n${page.links.map((link) => `  - ${yamlString(link)}`).join('\n')}`,
    '---',
  ]
    .filter(Boolean)
    .join('\n');

  const sections = [
    `# ${page.title}`,
    `> Proposed by **${page.author}**${discussed ? ` · discussed ${discussed}` : ''} · ${page.votes} votes · ${formatMinutes(page.totalTimeDiscussed)} of discussion`,
  ];
  const description = htmlToMarkdown(page.description);
  if (description) sections.push(`## Context\n\n${description}`);
  const notes = htmlToMarkdown(page.notes);
  sections.push(`## Notes and outcomes\n\n${notes || '_No notes yet._'}`);
  if (page.links.length > 0) {
    const titles = new Map((page.linkTitles ?? []).map((entry) => [entry.url, entry.title]));
    const items = page.links.map((link) => {
      const title = titles.get(link);
      return title ? `- [${title.replace(/([\\[\]])/g, '\\$1')}](<${link}>)` : `- <${link}>`;
    });
    sections.push(`## Links\n\n${items.join('\n')}`);
  }

  return `${frontMatter}\n\n${sections.join('\n\n')}\n`;
}

export function pageFileName(page: WikiPage) {
  const date = page.discussedAt ? `${page.discussedAt.slice(0, 10)}-` : '';
  return `${date}${slugify(page.title)}.md`;
}

/** A ZIP with an index and one folder per collection. */
export function buildWikiZip(pages: WikiPage[], collections: WikiCollection[], boardName: string): Blob {
  const byId = new Map(collections.map((collection) => [collection._id, collection]));
  const files: Record<string, Uint8Array> = {};
  const usedNames = new Set<string>();
  const indexLines: string[] = [
    `# ${boardName} knowledge base`,
    '',
    `Exported from Lean Coffee on ${new Date().toISOString().slice(0, 10)}. ${pages.length} pages.`,
  ];

  const groups = [
    ...collections.map((collection) => ({ name: collection.name, folder: slugify(collection.name), id: collection._id })),
    { name: 'Unsorted', folder: 'unsorted', id: null as string | null },
  ];

  for (const group of groups) {
    const groupPages = pages.filter((page) => page.collectionId === group.id);
    if (groupPages.length === 0) continue;
    indexLines.push('', `## ${group.name}`, '');
    for (const page of groupPages) {
      let path = `${group.folder}/${pageFileName(page)}`;
      for (let suffix = 2; usedNames.has(path); suffix += 1) path = `${group.folder}/${pageFileName(page).replace(/\.md$/, `-${suffix}.md`)}`;
      usedNames.add(path);
      files[path] = strToU8(buildPageMarkdown(page, group.id ? byId.get(group.id) : undefined, boardName));
      indexLines.push(`- [${page.title.replace(/([[\]])/g, '\\$1')}](${encodeURI(path)})`);
    }
  }

  files['README.md'] = strToU8(`${indexLines.join('\n')}\n`);
  const zipped = zipSync(files, { level: 6 });
  return new Blob([zipped], { type: 'application/zip' });
}
