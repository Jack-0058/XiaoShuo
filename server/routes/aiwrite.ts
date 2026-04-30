import { Hono } from 'hono';
import db from '../db';
import { callLLM } from '../llm';

const app = new Hono();

interface Novel {
  id: number; title: string; genre: string; description: string; narrative_structure: string;
}
interface Chapter {
  id: number; novel_id: number; title: string; summary: string; content: string;
}
interface Character {
  name: string; role: string; personality: string; motivation: string; appearance: string;
}
interface WorldSetting {
  category: string; title: string; content: string;
}
interface Memory {
  chapter_title: string; summary: string; key_events: string; foreshadowing: string;
}

function buildSystemPrompt(novel: Novel, characters: Character[], worldSettings: WorldSetting[], memories: Memory[]): string {
  const charSection = characters.slice(0, 6).map(ch =>
    `【${ch.name}】${ch.role === 'protagonist' ? '（主角）' : ch.role === 'antagonist' ? '（反派）' : '（配角）'} 性格：${ch.personality || '未设定'}；动机：${ch.motivation || '未设定'}；外貌：${ch.appearance || '未设定'}`
  ).join('\n');

  const worldSection = worldSettings.slice(0, 4).map(w =>
    `[${w.category}] ${w.title}：${w.content?.slice(0, 100) || ''}`
  ).join('\n');

  const memorySection = memories.slice(0, 3).map(m => {
    const events = (() => { try { return JSON.parse(m.key_events); } catch { return []; } })();
    return `章节《${m.chapter_title}》摘要：${m.summary}\n关键事件：${events.join('、')}`;
  }).join('\n\n');

  return `你是一位专业的网络小说写手，擅长写作各类类型小说。请根据以下设定，继续撰写故事内容。

【小说信息】
标题：${novel.title}
类型：${novel.genre || '未指定'}
简介：${novel.description || '无'}
叙事结构：${novel.narrative_structure || '无'}

【主要人物】
${charSection || '（暂无人物设定）'}

【世界观设定】
${worldSection || '（暂无世界观设定）'}

【近期剧情记忆】
${memorySection || '（暂无历史记忆）'}

写作要求：
1. 保持人物性格和行为逻辑的一致性
2. 文笔流畅，符合网络小说的叙事风格
3. 注重代入感，描写细腻
4. 不要重复前文已有的内容
5. 直接输出小说正文，不要有任何前言说明`;
}

// AI 续写
app.post('/novels/:novelId/ai-write', async (c) => {
  const novelId = Number(c.req.param('novelId'));
  const body = await c.req.json() as {
    chapterId: number;
    instruction?: string;
    extraPrompt?: string;
    currentContent?: string;
  };

  const novel = db.prepare('SELECT * FROM novels WHERE id = ?').get(novelId) as Novel | undefined;
  if (!novel) return c.json({ error: '小说不存在' }, 404);

  const chapter = db.prepare('SELECT * FROM chapters WHERE id = ?').get(body.chapterId) as Chapter | undefined;
  if (!chapter) return c.json({ error: '章节不存在' }, 404);

  const characters = db.prepare(
    'SELECT name, role, personality, motivation, appearance FROM characters WHERE novel_id = ? ORDER BY CASE role WHEN ? THEN 0 WHEN ? THEN 1 ELSE 2 END'
  ).all(novelId, 'protagonist', 'antagonist') as unknown as Character[];

  const worldSettings = db.prepare(
    'SELECT category, title, content FROM world_settings WHERE novel_id = ? ORDER BY category LIMIT 4'
  ).all(novelId) as unknown as WorldSetting[];

  const memories = db.prepare(`
    SELECT m.summary, m.key_events, m.foreshadowing, c.title as chapter_title
    FROM chapter_memories m JOIN chapters c ON m.chapter_id = c.id
    WHERE m.novel_id = ? ORDER BY c.order_index DESC LIMIT 3
  `).all(novelId) as unknown as Memory[];

  const systemPrompt = buildSystemPrompt(novel, characters, worldSettings, memories);

  const instructionMap: Record<string, string> = {
    '详细描写': '请进行细致的场景描写和人物心理刻画，注重画面感和代入感',
    '加快节奏': '请加快故事节奏，快速推进剧情发展，减少环境描写',
    '侧重对话': '请以对话为主推进剧情，展现人物性格，对话要自然生动',
    '写内心独白': '请深入描写人物的内心世界、情感波动和心理活动',
    '写场景氛围': '请着重描写场景环境和气氛，营造特定的情感基调',
  };

  const currentContent = body.currentContent || chapter.content || '';
  const tailContent = currentContent.slice(-500);

  const userPrompt = `当前章节：《${chapter.title}》
章节梗概：${chapter.summary || '无'}

${tailContent ? `前文末尾（请在此基础上续写）：\n${tailContent}\n\n` : ''}写作指令：${instructionMap[body.instruction || '详细描写'] || body.instruction || '继续发展剧情'}
${body.extraPrompt ? `额外要求：${body.extraPrompt}\n` : ''}
请续写约500-800字的小说正文：`;

  try {
    const result = await callLLM(userPrompt, systemPrompt);
    return c.json({ content: result });
  } catch (error) {
    return c.json({ error: error instanceof Error ? error.message : 'AI 生成失败' }, 500);
  }
});

// AI 精修
app.post('/chapters/:id/ai-refine', async (c) => {
  const chapterId = Number(c.req.param('id'));
  const body = await c.req.json() as {
    selectedText: string;
    instruction?: string;
  };
  if (!body.selectedText?.trim()) return c.json({ error: '请选择要精修的文字' }, 400);

  const chapter = db.prepare('SELECT novel_id FROM chapters WHERE id = ?').get(chapterId) as { novel_id: number } | undefined;
  if (!chapter) return c.json({ error: '章节不存在' }, 404);

  const novel = db.prepare('SELECT title, genre FROM novels WHERE id = ?').get(chapter.novel_id) as { title: string; genre: string } | undefined;

  const instructionMap: Record<string, string> = {
    '更生动': '使描写更加生动形象，增加感官细节，提高画面感',
    '更简洁': '精简文字，去除冗余，保持核心信息',
    '更有画面感': '增加视觉、听觉、嗅觉等感官描写，让读者身临其境',
    '转为古风': '将文字转化为古典风格，适当使用文言意境',
    '加强情感': '强化人物情感表达，让情绪更加真实动人',
  };

  const prompt = `请对以下小说文字进行精修改写。

小说：《${novel?.title || ''}》类型：${novel?.genre || ''}
精修指令：${instructionMap[body.instruction || '更生动'] || body.instruction || '使描写更加生动'}

原文：
${body.selectedText}

请直接输出精修后的文字，不要有任何解释说明：`;

  try {
    const result = await callLLM(prompt, '你是专业的文学编辑，擅长小说文字润色和改写。');
    return c.json({ content: result });
  } catch (error) {
    return c.json({ error: error instanceof Error ? error.message : 'AI 精修失败' }, 500);
  }
});

// AI 情节分支
app.post('/novels/:novelId/ai-branch', async (c) => {
  const novelId = Number(c.req.param('novelId'));
  const body = await c.req.json() as {
    chapterId: number;
    currentContent?: string;
    branchCount?: number;
  };

  const novel = db.prepare('SELECT title, genre FROM novels WHERE id = ?').get(novelId) as { title: string; genre: string } | undefined;
  if (!novel) return c.json({ error: '小说不存在' }, 404);

  const chapter = db.prepare('SELECT title, summary, content FROM chapters WHERE id = ?').get(body.chapterId) as Chapter | undefined;
  if (!chapter) return c.json({ error: '章节不存在' }, 404);

  const content = body.currentContent || chapter.content || '';
  const count = Math.min(body.branchCount || 3, 3);

  const prompt = `基于以下小说情节，请生成${count}个不同的故事走向分支。

小说：《${novel.title}》
当前章节：《${chapter.title}》
章节梗概：${chapter.summary || '无'}
当前剧情（末尾部分）：
${content.slice(-600)}

请生成${count}个截然不同的情节发展方向（每个约100-150字），以JSON格式返回：
[
  {"title": "分支一标题", "content": "该走向的剧情发展..."},
  {"title": "分支二标题", "content": "该走向的剧情发展..."}
]

只返回JSON数组，不要有其他文字：`;

  try {
    const result = await callLLM(prompt, '你是专业的小说创意策划师，擅长设计情节分支。');
    let branches: Array<{ title: string; content: string }>;
    try {
      const clean = result.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
      branches = JSON.parse(clean);
    } catch {
      branches = [{ title: '剧情走向', content: result.slice(0, 300) }];
    }
    return c.json({ branches });
  } catch (error) {
    return c.json({ error: error instanceof Error ? error.message : 'AI 生成失败' }, 500);
  }
});

export default app;
