import { Hono } from 'hono';
import db from '../db';

const app = new Hono();

app.get('/novels/:novelId/characters', (c) => {
  const characters = db.prepare(
    'SELECT * FROM characters WHERE novel_id = ? ORDER BY role, name'
  ).all(Number(c.req.param('novelId')));
  return c.json(characters);
});

app.post('/novels/:novelId/characters', async (c) => {
  const novelId = Number(c.req.param('novelId'));
  const body = await c.req.json() as {
    name: string;
    role?: string;
    age?: string;
    gender?: string;
    appearance?: string;
    personality?: string;
    background?: string;
    motivation?: string;
    secrets?: string;
    arc?: string;
    tags?: string[];
  };
  if (!body.name?.trim()) return c.json({ error: '人物名称不能为空' }, 400);

  const result = db.prepare(`
    INSERT INTO characters (novel_id, name, role, age, gender, appearance, personality, background, motivation, secrets, arc, tags)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    novelId,
    body.name.trim(),
    body.role || 'supporting',
    body.age || '',
    body.gender || '',
    body.appearance || '',
    body.personality || '',
    body.background || '',
    body.motivation || '',
    body.secrets || '',
    body.arc || '',
    JSON.stringify(body.tags || [])
  );
  return c.json(db.prepare('SELECT * FROM characters WHERE id = ?').get(result.lastInsertRowid), 201);
});

app.put('/characters/:id', async (c) => {
  const id = Number(c.req.param('id'));
  const body = await c.req.json() as Record<string, unknown>;
  const allowedFields = ['name', 'role', 'age', 'gender', 'appearance', 'personality', 'background', 'motivation', 'secrets', 'arc'];
  const updates: string[] = [];
  const values: (string | number | null)[] = [];

  for (const field of allowedFields) {
    if (body[field] !== undefined) {
      updates.push(`${field} = ?`);
      values.push(body[field] as string | number | null);
    }
  }
  if (body.tags !== undefined) {
    updates.push('tags = ?');
    values.push(JSON.stringify(body.tags));
  }
  if (updates.length === 0) return c.json({ error: '没有可更新的字段' }, 400);

  updates.push('updated_at = CURRENT_TIMESTAMP');
  values.push(id);
  db.prepare(`UPDATE characters SET ${updates.join(', ')} WHERE id = ?`).run(...values);
  return c.json(db.prepare('SELECT * FROM characters WHERE id = ?').get(id));
});

app.delete('/characters/:id', (c) => {
  const id = Number(c.req.param('id'));
  db.prepare('DELETE FROM character_relations WHERE char_a_id = ? OR char_b_id = ?').run(id, id);
  db.prepare('DELETE FROM characters WHERE id = ?').run(id);
  return c.json({ ok: true });
});

// 人物关系
app.get('/novels/:novelId/relations', (c) => {
  const relations = db.prepare('SELECT * FROM character_relations WHERE novel_id = ?').all(
    Number(c.req.param('novelId'))
  );
  return c.json(relations);
});

app.post('/novels/:novelId/relations', async (c) => {
  const novelId = Number(c.req.param('novelId'));
  const body = await c.req.json() as {
    char_a_id: number;
    char_b_id: number;
    relation_type: string;
    description?: string;
  };
  if (!body.char_a_id || !body.char_b_id || !body.relation_type) {
    return c.json({ error: '缺少必要字段' }, 400);
  }
  if (body.char_a_id === body.char_b_id) {
    return c.json({ error: '不能与自己建立关系' }, 400);
  }

  const result = db.prepare(`
    INSERT INTO character_relations (novel_id, char_a_id, char_b_id, relation_type, description)
    VALUES (?, ?, ?, ?, ?)
  `).run(novelId, body.char_a_id, body.char_b_id, body.relation_type, body.description || '');
  return c.json(db.prepare('SELECT * FROM character_relations WHERE id = ?').get(result.lastInsertRowid), 201);
});

app.put('/relations/:id', async (c) => {
  const id = Number(c.req.param('id'));
  const body = await c.req.json() as { relation_type?: string; description?: string };
  const updates: string[] = [];
  const values: (string | number | null)[] = [];
  if (body.relation_type !== undefined) { updates.push('relation_type = ?'); values.push(body.relation_type); }
  if (body.description !== undefined) { updates.push('description = ?'); values.push(body.description); }
  if (updates.length === 0) return c.json({ error: '没有可更新的字段' }, 400);
  values.push(id);
  db.prepare(`UPDATE character_relations SET ${updates.join(', ')} WHERE id = ?`).run(...values);
  return c.json(db.prepare('SELECT * FROM character_relations WHERE id = ?').get(id));
});

app.delete('/relations/:id', (c) => {
  db.prepare('DELETE FROM character_relations WHERE id = ?').run(Number(c.req.param('id')));
  return c.json({ ok: true });
});

export default app;
