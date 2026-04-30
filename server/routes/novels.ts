import { Hono } from 'hono';
import db from '../db';

// 初始化所有数据表
db.exec(`
  CREATE TABLE IF NOT EXISTS novels (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    description TEXT DEFAULT '',
    genre TEXT DEFAULT '',
    status TEXT DEFAULT 'draft',
    cover_color TEXT DEFAULT '#6366f1',
    word_count INTEGER DEFAULT 0,
    target_word_count INTEGER DEFAULT 100000,
    narrative_structure TEXT DEFAULT '',
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS chapters (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    novel_id INTEGER NOT NULL,
    parent_id INTEGER,
    type TEXT NOT NULL DEFAULT 'chapter',
    title TEXT NOT NULL,
    summary TEXT DEFAULT '',
    content TEXT DEFAULT '',
    order_index INTEGER DEFAULT 0,
    word_count INTEGER DEFAULT 0,
    status TEXT DEFAULT 'outline',
    pov_character_id INTEGER,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS characters (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    novel_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    role TEXT DEFAULT 'supporting',
    age TEXT DEFAULT '',
    gender TEXT DEFAULT '',
    appearance TEXT DEFAULT '',
    personality TEXT DEFAULT '',
    background TEXT DEFAULT '',
    motivation TEXT DEFAULT '',
    secrets TEXT DEFAULT '',
    arc TEXT DEFAULT '',
    tags TEXT DEFAULT '[]',
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS character_relations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    novel_id INTEGER NOT NULL,
    char_a_id INTEGER NOT NULL,
    char_b_id INTEGER NOT NULL,
    relation_type TEXT NOT NULL DEFAULT 'neutral',
    description TEXT DEFAULT ''
  );

  CREATE TABLE IF NOT EXISTS world_settings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    novel_id INTEGER NOT NULL,
    category TEXT NOT NULL DEFAULT 'other',
    title TEXT NOT NULL,
    content TEXT DEFAULT '',
    tags TEXT DEFAULT '[]',
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS chapter_memories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    novel_id INTEGER NOT NULL,
    chapter_id INTEGER NOT NULL UNIQUE,
    summary TEXT DEFAULT '',
    key_events TEXT DEFAULT '[]',
    character_states TEXT DEFAULT '[]',
    foreshadowing TEXT DEFAULT '[]',
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS content_versions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    chapter_id INTEGER NOT NULL,
    content TEXT NOT NULL,
    version_note TEXT DEFAULT '',
    word_count INTEGER DEFAULT 0,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );
`);

const app = new Hono();

app.get('/novels', (c) => {
  const novels = db.prepare('SELECT * FROM novels ORDER BY updated_at DESC').all();
  return c.json(novels);
});

app.post('/novels', async (c) => {
  const body = await c.req.json() as {
    title: string;
    description?: string;
    genre?: string;
    cover_color?: string;
    target_word_count?: number;
    narrative_structure?: string;
  };
  if (!body.title?.trim()) return c.json({ error: '标题不能为空' }, 400);

  const result = db.prepare(`
    INSERT INTO novels (title, description, genre, cover_color, target_word_count, narrative_structure)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(
    body.title.trim(),
    body.description || '',
    body.genre || '',
    body.cover_color || '#6366f1',
    body.target_word_count || 100000,
    body.narrative_structure || ''
  );
  const novel = db.prepare('SELECT * FROM novels WHERE id = ?').get(result.lastInsertRowid);
  return c.json(novel, 201);
});

app.get('/novels/:id', (c) => {
  const novel = db.prepare('SELECT * FROM novels WHERE id = ?').get(Number(c.req.param('id')));
  if (!novel) return c.json({ error: '小说不存在' }, 404);
  return c.json(novel);
});

app.put('/novels/:id', async (c) => {
  const id = Number(c.req.param('id'));
  const body = await c.req.json() as Record<string, unknown>;
  const allowedFields = ['title', 'description', 'genre', 'status', 'cover_color', 'target_word_count', 'narrative_structure'];
  const updates: string[] = [];
  const values: (string | number | null)[] = [];

  for (const field of allowedFields) {
    if (body[field] !== undefined) {
      updates.push(`${field} = ?`);
      values.push(body[field] as string | number | null);
    }
  }
  if (updates.length === 0) return c.json({ error: '没有可更新的字段' }, 400);

  updates.push('updated_at = CURRENT_TIMESTAMP');
  values.push(id);
  db.prepare(`UPDATE novels SET ${updates.join(', ')} WHERE id = ?`).run(...values);
  const novel = db.prepare('SELECT * FROM novels WHERE id = ?').get(id);
  return c.json(novel);
});

app.delete('/novels/:id', (c) => {
  const id = Number(c.req.param('id'));
  db.prepare('DELETE FROM content_versions WHERE chapter_id IN (SELECT id FROM chapters WHERE novel_id = ?)').run(id);
  db.prepare('DELETE FROM chapter_memories WHERE novel_id = ?').run(id);
  db.prepare('DELETE FROM chapters WHERE novel_id = ?').run(id);
  db.prepare('DELETE FROM character_relations WHERE novel_id = ?').run(id);
  db.prepare('DELETE FROM characters WHERE novel_id = ?').run(id);
  db.prepare('DELETE FROM world_settings WHERE novel_id = ?').run(id);
  db.prepare('DELETE FROM novels WHERE id = ?').run(id);
  return c.json({ ok: true });
});

export default app;
