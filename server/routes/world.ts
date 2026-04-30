import { Hono } from 'hono';
import db from '../db';

const app = new Hono();

app.get('/novels/:novelId/world', (c) => {
  const novelId = Number(c.req.param('novelId'));
  const category = c.req.query('category');
  let settings;
  if (category) {
    settings = db.prepare('SELECT * FROM world_settings WHERE novel_id = ? AND category = ? ORDER BY created_at DESC').all(novelId, category);
  } else {
    settings = db.prepare('SELECT * FROM world_settings WHERE novel_id = ? ORDER BY category, created_at DESC').all(novelId);
  }
  return c.json(settings);
});

app.post('/novels/:novelId/world', async (c) => {
  const novelId = Number(c.req.param('novelId'));
  const body = await c.req.json() as {
    category: string;
    title: string;
    content?: string;
    tags?: string[];
  };
  if (!body.title?.trim()) return c.json({ error: '标题不能为空' }, 400);
  if (!body.category) return c.json({ error: '分类不能为空' }, 400);

  const result = db.prepare(`
    INSERT INTO world_settings (novel_id, category, title, content, tags)
    VALUES (?, ?, ?, ?, ?)
  `).run(novelId, body.category, body.title.trim(), body.content || '', JSON.stringify(body.tags || []));
  return c.json(db.prepare('SELECT * FROM world_settings WHERE id = ?').get(result.lastInsertRowid), 201);
});

app.put('/world/:id', async (c) => {
  const id = Number(c.req.param('id'));
  const body = await c.req.json() as Record<string, unknown>;
  const updates: string[] = [];
  const values: (string | number | null)[] = [];

  if (body.title !== undefined) { updates.push('title = ?'); values.push(body.title as string); }
  if (body.content !== undefined) { updates.push('content = ?'); values.push(body.content as string); }
  if (body.category !== undefined) { updates.push('category = ?'); values.push(body.category as string); }
  if (body.tags !== undefined) { updates.push('tags = ?'); values.push(JSON.stringify(body.tags)); }
  if (updates.length === 0) return c.json({ error: '没有可更新的字段' }, 400);

  updates.push('updated_at = CURRENT_TIMESTAMP');
  values.push(id);
  db.prepare(`UPDATE world_settings SET ${updates.join(', ')} WHERE id = ?`).run(...values);
  return c.json(db.prepare('SELECT * FROM world_settings WHERE id = ?').get(id));
});

app.delete('/world/:id', (c) => {
  db.prepare('DELETE FROM world_settings WHERE id = ?').run(Number(c.req.param('id')));
  return c.json({ ok: true });
});

export default app;
