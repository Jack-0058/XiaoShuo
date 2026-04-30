import * as dotenv from 'dotenv';
dotenv.config();

const LLM_API_URL = process.env.LLM_API_URL || '';
const LLM_API_KEY = process.env.LLM_API_KEY || '';
const LLM_MODEL_ID = process.env.LLM_MODEL_ID || '';
const VLM_MODEL_ID = process.env.VLM_MODEL_ID || '';
const GEN_IMAGE_MODEL_ID = process.env.GEN_IMAGE_MODEL_ID || '';

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string | ContentPart[];
}

interface ContentPart {
  type: 'text' | 'image_url';
  text?: string;
  image_url?: { url: string; detail?: 'auto' | 'low' | 'high' };
}

interface LLMResponse {
  choices: {
    message: {
      content: string;
      images?: { image_url: { url: string } }[];
    };
  }[];
}

export type Tool = { googleSearch: Record<string, never> };

async function callAPI(model: string, messages: ChatMessage[], tools?: Tool[]): Promise<LLMResponse> {
  if (!LLM_API_URL) throw new Error('LLM_API_URL 环境变量未配置');
  if (!LLM_API_KEY) throw new Error('LLM_API_KEY 环境变量未配置');
  if (!model) throw new Error('模型 ID 未配置');

  const body: Record<string, unknown> = { model, messages };
  if (tools && tools.length > 0) body.tools = tools;

  let response: Response;
  try {
    response = await fetch(LLM_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${LLM_API_KEY}`,
      },
      body: JSON.stringify(body),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    throw new Error(`LLM API 网络请求失败: ${message}`);
  }

  if (!response.ok) {
    let errorDetail = '';
    try {
      const errorText = await response.text();
      try {
        const errorJson = JSON.parse(errorText);
        errorDetail = errorJson.error?.message || errorJson.message || errorText;
      } catch {
        errorDetail = errorText;
      }
    } catch {
      errorDetail = '无法读取错误响应';
    }
    throw new Error(`LLM API 返回错误 (HTTP ${response.status}): ${errorDetail.slice(0, 500)}`);
  }

  return await response.json();
}

export async function callLLM(prompt: string, systemPrompt?: string, tools?: Tool[]): Promise<string> {
  const messages: ChatMessage[] = [];
  if (systemPrompt) messages.push({ role: 'system', content: systemPrompt });
  messages.push({ role: 'user', content: prompt });
  const response = await callAPI(LLM_MODEL_ID, messages, tools);
  return response.choices[0]?.message?.content || '';
}

export async function callVLM(prompt: string, imageUrl: string, systemPrompt?: string): Promise<string> {
  const messages: ChatMessage[] = [];
  if (systemPrompt) messages.push({ role: 'system', content: systemPrompt });
  messages.push({
    role: 'user',
    content: [
      { type: 'text', text: prompt },
      { type: 'image_url', image_url: { url: imageUrl, detail: 'auto' } },
    ],
  });
  const response = await callAPI(VLM_MODEL_ID, messages);
  return response.choices[0]?.message?.content || '';
}

export async function callGenImage(prompt: string): Promise<string[]> {
  const messages: ChatMessage[] = [{ role: 'user', content: prompt }];
  const response = await callAPI(GEN_IMAGE_MODEL_ID, messages);
  const images = response.choices[0]?.message?.images || [];
  return images.map((img) => img.image_url.url);
}
