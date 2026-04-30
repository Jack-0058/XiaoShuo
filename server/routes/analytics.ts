import { Hono } from 'hono';
import db from '../db';

const app = new Hono();

app.get('/novels/:novelId/analytics', (c) => {
  const novelId = Number(c.req.param('novelId'));

  const novel = db.prepare('SELECT * FROM novels WHERE id = ?').get(novelId) as Record<string, unknown> | undefined;
  if (!novel) return c.json({ error: '小说不存在' }, 404);

  const chapters = db.prepare(
    'SELECT id, title, type, word_count, status, parent_id, order_index FROM chapters WHERE novel_id = ? ORDER BY order_index ASC'
  ).all(novelId) as Array<{ id: number; title: string; type: string; word_count: number; status: string; parent_id: number | null; order_index: number }>;

  const characterCount = (db.prepare('SELECT COUNT(*) as c FROM characters WHERE novel_id = ?').get(novelId) as { c: number }).c;
  const worldCount = (db.prepare('SELECT COUNT(*) as c FROM world_settings WHERE novel_id = ?').get(novelId) as { c: number }).c;
  const memoryCount = (db.prepare('SELECT COUNT(*) as c FROM chapter_memories WHERE novel_id = ?').get(novelId) as { c: number }).c;

  const doneChapters = chapters.filter(ch => ch.status === 'done').length;
  const draftChapters = chapters.filter(ch => ch.status === 'draft').length;
  const outlineChapters = chapters.filter(ch => ch.status === 'outline').length;

  const totalWordCount = chapters.reduce((sum, ch) => sum + (ch.word_count || 0), 0);

  // 章节字数分布（只取叶子章节，即节/章级别，最多30个）
  const leafChapters = chapters.filter(ch => ch.type !== 'volume').slice(0, 30);

  return c.json({
    novel,
    stats: {
      totalWordCount,
      targetWordCount: novel.target_word_count,
      chapterCount: chapters.length,
      doneChapters,
      draftChapters,
      outlineChapters,
      characterCount,
      worldCount,
      memoryCount,
      completionRate: novel.target_word_count
        ? Math.min(100, Math.round((totalWordCount / (novel.target_word_count as number)) * 100))
        : 0,
    },
    chapterWordCounts: leafChapters.map(ch => ({
      id: ch.id,
      title: ch.title,
      wordCount: ch.word_count || 0,
      status: ch.status,
    })),
  });
});

app.get('/novels/:novelId/export', (c) => {
  const novelId = Number(c.req.param('novelId'));
  const format = c.req.query('format') || 'txt';

  const novel = db.prepare('SELECT * FROM novels WHERE id = ?').get(novelId) as Record<string, unknown> | undefined;
  if (!novel) return c.json({ error: '小说不存在' }, 404);

  const chapters = db.prepare(`
    SELECT * FROM chapters WHERE novel_id = ? ORDER BY order_index ASC, id ASC
  `).all(novelId) as Array<{ id: number; title: string; type: string; content: string; summary: string; parent_id: number | null; order_index: number }>;

  let output = '';
  if (format === 'md') {
    output = `# ${novel.title}\n\n`;
    if (novel.description) output += `> ${novel.description}\n\n`;
    output += `**类型**：${novel.genre || '未分类'}  \n**字数**：${novel.word_count || 0}字\n\n---\n\n`;

    for (const ch of chapters) {
      if (ch.type === 'volume') {
        output += `## ${ch.title}\n\n`;
      } else if (ch.type === 'chapter') {
        output += `### ${ch.title}\n\n`;
        if (ch.content?.trim()) output += ch.content + '\n\n';
      } else {
        output += `#### ${ch.title}\n\n`;
        if (ch.content?.trim()) output += ch.content + '\n\n';
      }
    }
  } else {
    output = `${novel.title}\n${'═'.repeat(40)}\n\n`;
    if (novel.description) output += `${novel.description}\n\n`;

    for (const ch of chapters) {
      if (ch.type === 'volume') {
        output += `\n${'─'.repeat(40)}\n${ch.title}\n${'─'.repeat(40)}\n`;
      } else if (ch.type === 'chapter') {
        output += `\n【${ch.title}】\n\n`;
        if (ch.content?.trim()) output += ch.content + '\n\n';
      } else {
        output += `\n${ch.title}\n\n`;
        if (ch.content?.trim()) output += ch.content + '\n\n';
      }
    }
  }

  const filename = `${novel.title}_${new Date().toISOString().slice(0, 10)}.${format}`;
  c.header('Content-Type', format === 'md' ? 'text/markdown; charset=utf-8' : 'text/plain; charset=utf-8');
  c.header('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(filename)}`);
  return c.body(output);
});

export default app;
