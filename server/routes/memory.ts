import { Hono } from 'hono';
import db from '../db';
import { callLLM } from '../llm';

const app = new Hono();

app.get('/chapters/:id/memory', (c) => {
  const memory = db.prepare('SELECT * FROM chapter_memories WHERE chapter_id = ?').get(
    Number(c.req.param('id'))
  );
  return c.json(memory || null);
});

app.post('/chapters/:id/memory/generate', async (c) => {
  const chapterId = Number(c.req.param('id'));
  const chapter = db.prepare('SELECT * FROM chapters WHERE id = ?').get(chapterId) as {
    id: number; novel_id: number; title: string; content: string; summary: string;
  } | undefined;
  if (!chapter) return c.json({ error: '章节不存在' }, 404);
  if (!chapter.content?.trim()) return c.json({ error: '章节内容为空，无法生成摘要' }, 400);

  const prompt = `请分析以下小说章节，提取关键信息并生成结构化摘要。

章节标题：${chapter.title}
章节梗概：${chapter.summary || '无'}

章节正文：
${chapter.content.slice(0, 3000)}${chapter.content.length > 3000 ? '\n...[内容已截断]' : ''}

请以JSON格式返回以下内容（不要有其他文字，只返回JSON）：
{
  "summary": "100-200字的章节总结",
  "key_events": ["关键事件1", "关键事件2", "关键事件3"],
  "character_states": ["人物A：当前状态/位置/心情", "人物B：当前状态"],
  "foreshadowing": ["伏笔/悬念1（如有）", "伏笔/悬念2（如有）"]
}`;

  try {
    const result = await callLLM(prompt, '你是专业的文学分析助手，擅长提取故事关键信息。请严格按照JSON格式返回，不要有markdown代码块。');
    let parsed: {
      summary: string;
      key_events: string[];
      character_states: string[];
      foreshadowing: string[];
    };
    try {
      const clean = result.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
      parsed = JSON.parse(clean);
    } catch {
      parsed = {
        summary: result.slice(0, 200),
        key_events: [],
        character_states: [],
        foreshadowing: [],
      };
    }

    const existing = db.prepare('SELECT id FROM chapter_memories WHERE chapter_id = ?').get(chapterId);
    if (existing) {
      db.prepare(`
        UPDATE chapter_memories
        SET summary = ?, key_events = ?, character_states = ?, foreshadowing = ?, updated_at = CURRENT_TIMESTAMP
        WHERE chapter_id = ?
      `).run(
        parsed.summary,
        JSON.stringify(parsed.key_events || []),
        JSON.stringify(parsed.character_states || []),
        JSON.stringify(parsed.foreshadowing || []),
        chapterId
      );
    } else {
      db.prepare(`
        INSERT INTO chapter_memories (novel_id, chapter_id, summary, key_events, character_states, foreshadowing)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(
        chapter.novel_id,
        chapterId,
        parsed.summary,
        JSON.stringify(parsed.key_events || []),
        JSON.stringify(parsed.character_states || []),
        JSON.stringify(parsed.foreshadowing || [])
      );
    }

    return c.json(db.prepare('SELECT * FROM chapter_memories WHERE chapter_id = ?').get(chapterId));
  } catch (error) {
    return c.json({ error: error instanceof Error ? error.message : 'AI 生成失败' }, 500);
  }
});

app.get('/novels/:novelId/memories', (c) => {
  const novelId = Number(c.req.param('novelId'));
  const limit = Number(c.req.query('limit') || '5');
  const memories = db.prepare(`
    SELECT m.*, c.title as chapter_title, c.order_index
    FROM chapter_memories m
    JOIN chapters c ON m.chapter_id = c.id
    WHERE m.novel_id = ?
    ORDER BY c.order_index DESC
    LIMIT ?
  `).all(novelId, limit);
  return c.json(memories);
});

export default app;
