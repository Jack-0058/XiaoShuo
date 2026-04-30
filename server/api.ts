import { Hono } from 'hono';
import { getCookie } from 'hono/cookie';
import * as dotenv from 'dotenv';
dotenv.config();

import { callLLM, callVLM, callGenImage, type Tool } from './llm';
import novelsRouter from './routes/novels';
import chaptersRouter from './routes/chapters';
import charactersRouter from './routes/characters';
import worldRouter from './routes/world';
import memoryRouter from './routes/memory';
import aiwriteRouter from './routes/aiwrite';
import analyticsRouter from './routes/analytics';
import db from './db';

const app = new Hono();

// 健康检查
app.get('/health', (c) => c.json({ ok: true, timestamp: Date.now() }));

// 当前用户身份
app.get('/me', (c) => {
  const token = getCookie(c, 'liteapp_ulp_token');
  return c.json({ authenticated: !!token });
});

// 挂载业务路由
app.route('/', novelsRouter);
app.route('/', chaptersRouter);
app.route('/', charactersRouter);
app.route('/', worldRouter);
app.route('/', memoryRouter);
app.route('/', aiwriteRouter);
app.route('/', analyticsRouter);

// LLM 通用接口（前端 lib/llm.ts 使用）
app.post('/llm', async (c) => {
  try {
    const { prompt, systemPrompt, tools } = await c.req.json();
    if (!prompt || typeof prompt !== 'string') return c.json({ error: '缺少 prompt 参数' }, 400);
    const toolsArray = Array.isArray(tools) ? tools as Tool[] : undefined;
    const result = await callLLM(prompt, systemPrompt, toolsArray);
    return c.json({ result });
  } catch (error) {
    return c.json({ error: error instanceof Error ? error.message : 'LLM 调用失败' }, 500);
  }
});

app.post('/vlm', async (c) => {
  try {
    const { prompt, imageUrl, systemPrompt } = await c.req.json();
    if (!prompt || !imageUrl) return c.json({ error: '缺少 prompt 或 imageUrl 参数' }, 400);
    const result = await callVLM(prompt, imageUrl, systemPrompt);
    return c.json({ result });
  } catch (error) {
    return c.json({ error: error instanceof Error ? error.message : 'VLM 调用失败' }, 500);
  }
});

app.post('/gen-image', async (c) => {
  try {
    const { prompt } = await c.req.json();
    if (!prompt || typeof prompt !== 'string') return c.json({ error: '缺少 prompt 参数' }, 400);
    const images = await callGenImage(prompt);
    return c.json({ images });
  } catch (error) {
    return c.json({ error: error instanceof Error ? error.message : '生图失败' }, 500);
  }
});

// SQLite 示例（保留脚手架演示）
db.exec(`
  CREATE TABLE IF NOT EXISTS scaffold_demo (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    type TEXT DEFAULT 'default',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )
`);

app.get('/demo', (c) => {
  const stats = db.prepare('SELECT type, COUNT(*) as count FROM scaffold_demo WHERE type = ? GROUP BY type').all('default');
  return c.json(stats);
});

export default app;
