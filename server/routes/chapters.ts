import { Hono } from 'hono';
import db from '../db';

const app = new Hono();

app.get('/novels/:novelId/chapters', (c) => {
  const novelId = Number(c.req.param('novelId'));
  const chapters = db.prepare('SELECT * FROM chapters WHERE novel_id = ? ORDER BY order_index ASC, id ASC').all(novelId);
  return c.json(chapters);
});

app.post('/novels/:novelId/chapters', async (c) => {
  const novelId = Number(c.req.param('novelId'));
  const body = await c.req.json() as {
    title: string;
    type?: string;
    parent_id?: number | null;
    summary?: string;
    order_index?: number;
  };
  if (!body.title?.trim()) return c.json({ error: '标题不能为空' }, 400);

  const maxOrder = db.prepare(
    'SELECT MAX(order_index) as max_order FROM chapters WHERE novel_id = ? AND parent_id IS ?'
  ).get(novelId, body.parent_id ?? null) as { max_order: number | null };

  const orderIndex = body.order_index ?? (maxOrder.max_order ?? -1) + 1;

  const result = db.prepare(`
    INSERT INTO chapters (novel_id, parent_id, type, title, summary, order_index)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(
    novelId,
    body.parent_id ?? null,
    body.type || 'chapter',
    body.title.trim(),
    body.summary || '',
    orderIndex
  );
  const chapter = db.prepare('SELECT * FROM chapters WHERE id = ?').get(result.lastInsertRowid);
  return c.json(chapter, 201);
});

app.get('/chapters/:id', (c) => {
  const chapter = db.prepare('SELECT * FROM chapters WHERE id = ?').get(Number(c.req.param('id')));
  if (!chapter) return c.json({ error: '章节不存在' }, 404);
  return c.json(chapter);
});

app.put('/chapters/:id', async (c) => {
  const id = Number(c.req.param('id'));
  const body = await c.req.json() as Record<string, unknown>;
  const allowedFields = ['title', 'summary', 'content', 'status', 'pov_character_id', 'order_index', 'parent_id'];
  const updates: string[] = [];
  const values: (string | number | null)[] = [];

  for (const field of allowedFields) {
    if (body[field] !== undefined) {
      updates.push(`${field} = ?`);
      values.push(body[field] as string | number | null);
    }
  }

  if (body.content !== undefined) {
    const wordCount = String(body.content).replace(/[#*_`>~\-\[\]()]/g, '').replace(/\s+/g, '').length;
    updates.push('word_count = ?');
    values.push(wordCount);
  }

  if (updates.length === 0) return c.json({ error: '没有可更新的字段' }, 400);
  updates.push('updated_at = CURRENT_TIMESTAMP');
  values.push(id);

  db.prepare(`UPDATE chapters SET ${updates.join(', ')} WHERE id = ?`).run(...values);

  // 更新小说总字数
  const chapter = db.prepare('SELECT * FROM chapters WHERE id = ?').get(id) as { novel_id: number } | undefined;
  if (chapter) {
    db.prepare(`
      UPDATE novels SET word_count = (
        SELECT COALESCE(SUM(word_count), 0) FROM chapters WHERE novel_id = ?
      ), updated_at = CURRENT_TIMESTAMP WHERE id = ?
    `).run(chapter.novel_id, chapter.novel_id);
  }

  return c.json(db.prepare('SELECT * FROM chapters WHERE id = ?').get(id));
});

app.delete('/chapters/:id', (c) => {
  const id = Number(c.req.param('id'));
  const chapter = db.prepare('SELECT novel_id FROM chapters WHERE id = ?').get(id) as { novel_id: number } | undefined;

  db.prepare('DELETE FROM content_versions WHERE chapter_id = ?').run(id);
  db.prepare('DELETE FROM chapter_memories WHERE chapter_id = ?').run(id);
  // 递归删除子章节
  const deleteChildren = (parentId: number) => {
    const children = db.prepare('SELECT id FROM chapters WHERE parent_id = ?').all(parentId) as { id: number }[];
    for (const child of children) {
      deleteChildren(child.id);
      db.prepare('DELETE FROM content_versions WHERE chapter_id = ?').run(child.id);
      db.prepare('DELETE FROM chapter_memories WHERE chapter_id = ?').run(child.id);
      db.prepare('DELETE FROM chapters WHERE id = ?').run(child.id);
    }
  };
  deleteChildren(id);
  db.prepare('DELETE FROM chapters WHERE id = ?').run(id);

  if (chapter) {
    db.prepare(`
      UPDATE novels SET word_count = (
        SELECT COALESCE(SUM(word_count), 0) FROM chapters WHERE novel_id = ?
      ) WHERE id = ?
    `).run(chapter.novel_id, chapter.novel_id);
  }

  return c.json({ ok: true });
});

app.post('/chapters/reorder', async (c) => {
  const body = await c.req.json() as { items: { id: number; order_index: number; parent_id: number | null }[] };
  if (!Array.isArray(body.items)) return c.json({ error: '无效的排序数据' }, 400);

  for (const item of body.items) {
    db.prepare('UPDATE chapters SET order_index = ?, parent_id = ? WHERE id = ?').run(
      item.order_index,
      item.parent_id ?? null,
      item.id
    );
  }
  return c.json({ ok: true });
});

// 版本历史
app.get('/chapters/:id/versions', (c) => {
  const versions = db.prepare(
    'SELECT id, chapter_id, version_note, word_count, created_at FROM content_versions WHERE chapter_id = ? ORDER BY created_at DESC LIMIT 20'
  ).all(Number(c.req.param('id')));
  return c.json(versions);
});

app.post('/chapters/:id/versions', async (c) => {
  const id = Number(c.req.param('id'));
  const chapter = db.prepare('SELECT content, word_count FROM chapters WHERE id = ?').get(id) as {
    content: string; word_count: number;
  } | undefined;
  if (!chapter) return c.json({ error: '章节不存在' }, 404);

  const body = await c.req.json() as { version_note?: string };
  const result = db.prepare(
    'INSERT INTO content_versions (chapter_id, content, version_note, word_count) VALUES (?, ?, ?, ?)'
  ).run(id, chapter.content, body.version_note || '', chapter.word_count);

  // 只保留最近 20 个版本
  db.prepare(`
    DELETE FROM content_versions WHERE chapter_id = ? AND id NOT IN (
      SELECT id FROM content_versions WHERE chapter_id = ? ORDER BY created_at DESC LIMIT 20
    )
  `).run(id, id);

  return c.json({ id: result.lastInsertRowid, ok: true }, 201);
});

app.get('/chapters/:id/versions/:versionId/content', (c) => {
  const version = db.prepare('SELECT content FROM content_versions WHERE id = ? AND chapter_id = ?').get(
    Number(c.req.param('versionId')),
    Number(c.req.param('id'))
  ) as { content: string } | undefined;
  if (!version) return c.json({ error: '版本不存在' }, 404);
  return c.json(version);
});

export default app;
