/**
 * Start a post:  npm run new -- <column> <slug> ["Title"]
 *
 *   npm run new -- being first-snow "下雪了"
 */
import { existsSync, readdirSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { columns } from '../src/lib/columns.ts';

const [columnId, slug, title = '标题'] = process.argv.slice(2);
const column = columns.find((c) => c.id === columnId || c.letter === columnId?.toUpperCase());

if (!column || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug ?? '')) {
  console.error('Usage: npm run new -- <column> <slug> ["Title"]\n');
  for (const c of columns) console.error(`  ${c.letter}  ${c.id.padEnd(8)} ${c.name.zh}  ${c.what.zh}`);
  console.error('\nThe slug becomes the address: lower case letters, digits and hyphens.');
  process.exit(1);
}

const posts = new URL('../src/content/posts/', import.meta.url);
const folder = new URL(`${column.id}/${slug}/`, posts);
if (existsSync(folder)) {
  console.error(`${column.id}/${slug} already exists.`);
  process.exit(1);
}

const shelf = new URL(`${column.id}/`, posts);
const count = existsSync(shelf) ? readdirSync(shelf, { withFileTypes: true }).filter((d) => d.isDirectory()).length : 0;

const now = new Date();
const offset = -now.getTimezoneOffset();
const pad = (n) => String(Math.trunc(Math.abs(n))).padStart(2, '0');
const local = new Date(now.getTime() + offset * 60_000).toISOString().slice(0, 16);
const date = `${local}:00${offset < 0 ? '-' : '+'}${pad(offset / 60)}:${pad(offset % 60)}`;

await mkdir(folder, { recursive: true });
await writeFile(
  new URL('zh.md', folder),
  `---
title: ${JSON.stringify(title)}
description: 一两句话说清这篇写了什么。会显示在列表、文章开头和搜索结果里。
date: ${date}
# 5 全是人写的 / 4 AI 挑过错字 / 3 AI 翻译 / 2 AI 起草、人大改 / 1 AI 写、人审过 / 0 AI 写、没审
human: 5
tags: []
draft: true
---

`,
);

console.log(`src/content/posts/${column.id}/${slug}/zh.md`);
console.log(`Number: ${column.letter}${column.balls[count % 15]}`);
console.log('It shows up in `npm run dev` right away. Remove "draft: true" to publish it.');
console.log('For an English version, add en.md next to it.');
