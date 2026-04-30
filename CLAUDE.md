# Claude 项目开发规范

此文件包含了在本项目中进行开发时需要遵守的规范和原则。请严格遵守以下规则：

## 0. 对话语言要求（强制）
- 必须使用中文（简体中文）回复所有内容
- 代码注释、说明、交互信息全部使用中文

## 1. 脚手架文件优先原则

**必须优先参考现有路径下的脚手架文件**

- 在添加或修改功能时，首先查看项目中已有的代码结构和实现模式
- 遵循项目现有的代码风格和架构设计
- 不要引入与现有模式冲突的新方案
- 例如：
  - 已有 `lib/llm.ts` 提供 LLM 调用功能，优先使用而不是重新实现
  - 已有 TypeScript 配置和路径别名（`@/*`），遵循现有配置

## 2. 路径使用原则（⚠️ 最重要 - 必须严格遵守）

**所有路径（API 请求、静态资源、页面导航）必须使用相对路径（`./` 开头），严禁使用绝对路径或完整 URL。这是本项目最核心的规范，违反将导致应用在生产环境完全无法工作！**

应用运行在二级路径代理下（`/preview/project-id/`、`/deploy/app-name/`），绝对路径会指向错误位置。

```typescript
// ❌ 严禁：以下写法在生产环境全部 404
fetch('/api/data')                        // 绝对路径
fetch('/api/products')                    // 绝对路径
fetch('http://localhost:3000/api/data')   // 完整 URL
<img src="/images/logo.jpg" />            // 绝对路径
window.location.href = '/about'           // 绝对路径

// ✅ 正确：所有路径必须以 ./ 开头
fetch('./api/data')
fetch('./api/products')
<img src="./images/logo.jpg" />
<a href="./about">关于</a>
```

**⚠️ 路径违规是最高频错误，每次生成或修改代码后必须执行 §18 校验二的 grep 检查。**

## 3. ES 模块规范

**本项目使用 ES 模块，禁止使用 CommonJS 语法**

```typescript
// ❌ 错误：require 会导致 "Dynamic require is not supported" 错误
const os = require('os');

// ✅ 正确：使用 import
import * as os from 'os';
import * as fs from 'fs';
import { Hono } from 'hono';
```

## 4. 文档生成限制

**除非用户明确要求，禁止创建任何 .md 文档文件（README、CHANGELOG、API 文档等）。** 代码注释应简洁实用。

## 5. LLM 调用规范

**LLM 环境变量已由平台预置，无需手动配置！**

- **禁止**创建 `.env` 文件配置 LLM 相关变量（平台已预置，无需手动配置）；其他业务配置如需本地覆盖可使用 `.env`，但**禁止提交到代码仓库**
- **禁止**在代码中硬编码 API 密钥、服务器地址或模型 ID
- **直接使用** `lib/llm.ts` 提供的工具函数调用 LLM（仅限 `src/` 前端代码，因为它通过相对 URL 调用 API；`server/` 已内置独立的 LLM 函数）：
  - `callLLM(prompt, systemPrompt?, tools?)` - 文本生成（可选联网搜索）
  - `callVLM(prompt, imageUrl, systemPrompt?)` - 多模态（图文）
  - `callGenImage(prompt)` - 图片生成

### 使用 Google Search 联网搜索

当需要获取最新信息或进行联网搜索时，在 `callLLM` 中传入 `tools` 参数：

```typescript
import { callLLM } from '../lib/llm';

// 普通调用
const result = await callLLM('你好');

// 使用 Google Search 进行联网搜索
const result = await callLLM(
  '今天北京的天气怎么样？',
  undefined, // systemPrompt
  [{ googleSearch: {} }]
);
```

支持的工具类型：
- `{ googleSearch: {} }` - Google 搜索，用于获取最新网络信息

### LLM 并发限制（⚠️ 强制）

**所有 LLM 调用必须严格控制并发，提交速率不得超过 10 QPS（每秒 10 次请求）。**

- 批量调用时必须使用队列或限流器控制并发数，推荐使用 `p-limit` 或手动信号量
- 禁止使用无限制的 `Promise.all()` 并发提交大量 LLM 请求
- 如果用户要求提升并发上限，请告知：**当前额度限制为 10 QPS，如需提升请联系平台管理员增加配额**

```typescript
// ❌ 错误：不限并发，可能瞬间提交数百个请求
const results = await Promise.all(items.map(item => callLLM(item.prompt)));

// ✅ 正确：使用 p-limit 限制并发为 10
import pLimit from 'p-limit';
const limit = pLimit(10);
const results = await Promise.all(items.map(item => limit(() => callLLM(item.prompt))));
```

### 环境变量使用限制（重要）

**禁止在客户端（React）代码中使用 `process.env`！**

```typescript
// ❌ 错误：在 src/ 目录的 React 组件中使用 process.env
const apiKey = process.env.API_KEY; // 浏览器中会报 ReferenceError

// ✅ 正确：仅在 server/ 目录的服务端代码中使用
// server/api.ts
const apiKey = process.env.API_KEY;
```

**原因：**
- 浏览器环境中不存在 Node.js 的 `process` 对象
- 会导致 `ReferenceError: process is not defined` 运行时错误
- 环境变量（如 API 密钥）不应暴露到客户端

**替代方案：** 如需在客户端展示配置信息，通过 API 接口从服务端获取（脱敏后）。

## 6. 代码实现原则

- 生成简约有高级感的 UI 界面，使用 Tailwind CSS v4
- 保持代码简洁，避免过度工程，优先使用 TypeScript 类型安全
- 前端组件放 `src/`，工具函数放 `lib/`，后端 API 放 `server/`
- `server/` 中可导入 `../lib/` 共享代码，但禁止运行时导入 `../src/`（详见 §10）
- 禁止在启动过程中创建耗时初始化任务，应在启动后异步处理
- 添加依赖必须使用 `pnpm add <package>`（禁止使用 npm/yarn）
- **列表数据必须分页**：当数据量可能较大时，API 必须支持分页返回（`page` + `pageSize` 参数），前端必须实现分页或滚动加载展示，禁止一次性返回和渲染全部数据

### 依赖与部署优化（⚠️ 重要）

**轻应用部署时需在云端执行 npm install + build，总耗时不能超过 5 分钟，否则部署失败。**

- **单 package.json 原则**：所有依赖统一在根目录管理，严禁创建独立的 client/server 子项目各自维护 package.json
- **新增依赖前评估体积**：优先选择轻量或零依赖的包；如果某功能可用少量代码实现（<100 行），优先自行实现
- **能力相同时选更轻的方案**：例如表格导出优先考虑 CSV 等无依赖方案，仅在用户明确需要 .xlsx 格式时才引入 xlsx 库
- **构建流程简单化**：优先仅使用 `vite build`，避免多阶段编译

## 7. Tailwind CSS v4 语法规范（重要）

**本项目使用 Tailwind CSS v4，语法与 v3 完全不同！**

```css
/* ✅ v4 语法 */
@import "tailwindcss";

/* ❌ v3 语法，在 v4 中报错！ */
@tailwind base;
@tailwind components;
@tailwind utilities;
```

- 使用 `@import "tailwindcss"` 替代 `@tailwind` 指令
- 使用 `@tailwindcss/vite` 插件，无需 `postcss.config.js` 和 `tailwind.config.js`

## 8. 禁止修改的配置文件

**禁止修改或删除：`vite.config.ts`、`tsconfig.json`**（由脚手架生成）

## 9. 项目结构

```
.
├── src/                  # React 前端代码
│   ├── main.tsx         # 应用入口
│   ├── App.tsx          # 根组件
│   ├── index.css        # 全局样式（Tailwind v4）
│   └── vite-env.d.ts    # Vite 类型定义
├── server/               # 后端 API 代码
│   ├── api.ts           # API 路由定义（Hono App）
│   └── db.ts            # SQLite 数据库连接
├── lib/                  # 前端工具库
│   └── llm.ts           # LLM 调用工具（前端版本）
├── data/                 # 持久化数据目录（自动创建）
│   └── database.db      # SQLite 数据库
├── public/               # 静态资源
├── index.html            # HTML 入口
├── package.json          # 依赖配置
├── vite.config.ts        # Vite 配置（挂载 server/api.ts）
├── tsconfig.json         # TypeScript 配置
└── CLAUDE.md            # 本文件（AI 开发规范）
```

## 10. API 路由开发

**API 路由在 `server/api.ts` 中定义（Hono 框架），由 `vite.config.ts` 自动挂载到 `/api` 路径。** 开发和生产环境共用同一份代码。

### server/ 目录导入规则

```typescript
// ✅ server/ 内部互相导入（推荐）
import { someUtil } from './utils/helper';
import db from './db';

// ✅ 导入 lib/ 共享工具
import { someHelper } from '../lib/helper';

// ✅ 仅导入类型（编译后无运行时代码）
import type { UserType } from '../src/types/user';

// ❌ 禁止运行时导入 src/（前端代码依赖浏览器 API，Node.js 中无法运行）
import { someComponent } from '../src/components/Button';
```

**说明：** `server/` 代码由 Vite 插件单独编译（dev 用 ssrLoadModule，build 用 esbuild），`../lib/` 导入可正常工作。但 `../src/` 的运行时导入禁止（React 组件等在 Node.js 中无法运行）。注意 `lib/llm.ts` 使用浏览器相对 URL，不适合在 server/ 中导入。

### 路由示例

```typescript
import { Hono } from 'hono';
const app = new Hono();

app.get('/hello', (c) => c.json({ message: 'Hello!' }));
app.post('/echo', async (c) => c.json({ received: await c.req.json() }));

export default app;
```

前端调用：`fetch('./api/hello')`（使用相对路径）

## 11. 沙箱环境限制（重要）

**轻应用运行在沙箱环境中，超过 5 分钟无访问会被自动回收。** 因此：
- **不建议创建定时任务**（如 setInterval、cron、node-schedule 等），沙箱回收后定时任务不会执行
- 如果用户要求创建定时任务，必须明确告知：「轻应用沙箱环境超过 5 分钟无访问会被回收，定时任务无法可靠运行，建议改用请求触发的方式实现」
- 替代方案：使用用户访问时按需执行的逻辑（如页面加载时检查并更新数据）
- **若确需在 server/ 顶层用 setInterval/setTimeout，必须链式 `.unref()`**（强制）。否则 `vite build` 加载 `vite.config.ts → server/api.ts` 时会被定时器吊住事件循环，build 进程不退出，部署超时失败；`.unref()` 不影响 dev/preview 触发：
  ```ts
  setInterval(cleanup, 10 * 60 * 1000).unref();   // ✅
  setTimeout(initFts, 35_000).unref();            // ✅
  ```

### 批量任务推理场景（⚠️ 重要）

**如果用户有批量任务推理的需求（如对大量数据逐条调用 LLM 处理），必须提前告知以下注意事项：**

1. **沙箱回收风险**：轻应用 10 分钟无访问会被自动回收，长时间运行的批量任务会因沙箱回收而中断。如需长时间运行，请联系平台管理员将应用加入白名单
2. **禁止浏览器驱动逐条推理**：不要在前端通过浏览器逐条触发每个 item 的推理请求（如 for 循环逐个 fetch），必须在后端（server/）实现迭代循环，由一个 API 请求触发后在服务端自动遍历所有待处理项，最多允许 10 个并发提交 LLM 任务
3. **断点续传与持久化**：批量任务必须实现断点续传机制——将每个 item 的处理状态持久化到 SQLite（`./data/database.db`），记录已完成/未完成状态。沙箱重启后可从上次中断的位置继续执行，而非从头开始
4. **代码修改触发重启**：在长任务运行期间修改代码会触发开发服务器热重载，导致正在运行的后台任务中断。因此修改代码后需要重新触发批量任务的执行（得益于断点续传，会从上次中断处继续）

**告知用户的模板话术：**
> 批量推理任务注意事项：
> - 轻应用沙箱 10 分钟无访问会被终止，长任务需要保持浏览器页面的开启或联系天枢轻应用管理员加白名单
> - 已实现断点续传，中断后重新触发支持从上次位置继续
> - 批量任务建议发布后从 首页-已部署应用 中运行，否则编辑模式修改代码后会触发程序重启，需重新触发执行

## 12. 安全编码规范（强制）

### 12.1 应用合规边界

**仅允许生成安全、合法的应用。** 禁止创建：内网穿透/隧道、DDoS/攻击工具、环境变量泄露页面、恶意爬虫、漏洞利用工具、隐私追踪工具，以及任意 SQL/命令执行接口、绕过认证的隐藏入口等"后门"接口。

### 12.2 核心原则

- **安全优先**：功能与安全冲突时，始终优先安全
- **最小暴露**：只对外暴露必要 API；非公开接口必须鉴权
- **不信任输入**：所有用户输入必须校验，所有动态输出必须转义
- **纵深防御**：不依赖单一防护，前后端双重校验

### 12.3 关键风险防护清单

| 风险 | 必须做 | 严禁做 |
|---|---|---|
| **SQL 注入** | 使用 `?` 参数化查询（详见 §15） | 字符串拼接 SQL |
| **命令注入** | 用 `execFile`/`spawn` 传参数数组 + 输入白名单 | 用户输入拼接到 shell 字符串、`eval()` 执行用户输入 |
| **XSS** | 依赖 React JSX 自动转义；富文本走白名单过滤 | 用 `dangerouslySetInnerHTML` 渲染未消毒的用户输入 |
| **路径遍历** | 校验文件名、`path.resolve` 后判断目标在允许目录前缀内 | 直接将用户传入的路径用于文件读写 |
| **越权 (IDOR)** | 操作前从 session/Cookie 取身份并校验资源归属，资源 ID 用 UUID | 信任客户端传入的 userId/资源ID |
| **未授权访问** | 敏感接口在 server/ 中明确校验登录态 | 把鉴权完全交给前端隐藏入口 |
| **敏感信息泄露** | 日志/响应脱敏；错误信息通用化（如"请求失败"） | 返回堆栈/SQL/文件路径；日志打印密码/token/密钥 |
| **硬编码凭证** | 凭证通过环境变量或 Cookie 实时获取（参见 §5、§17） | 代码中嵌入 API Key、密码、AK/SK、token |
| **SSRF** | 用户传入的 URL 必须域名白名单校验 | 直接 fetch 用户 URL；允许 `file://`/`gopher://` 等非 http(s) 协议；允许访问内网 IP（**例外**：MCP Proxy `127.0.0.1:30001` 是平台预置服务，按 §17 调用是允许的） |
| **文件上传** | 扩展名白名单 + MIME + Magic Number；随机文件名；存放 `./data/uploads/` | 仅校验扩展名；用户控制存储路径；上传目录可执行 |
| **防暴力破解** | 登录/验证码下发等关键操作做频率限制；验证码后端生成与校验 | 无限制的登录尝试或验证码下发 |
| **业务逻辑** | 支付/转账等关键操作使用幂等 token 或一次性 token | 仅靠前端按钮 disable 防止重复提交 |

### 12.4 安全防护标签（识别到风险必须输出）

代码生成过程中识别并处理安全风险时，**必须**用以下格式向用户说明：

```
> [!WARNING] [SEC-{类型}:{动作}]
> {发现的风险} + {已修复/替代方案/建议措施}
```

- **常用类型**：`SQLi` / `XSS` / `CMDi` / `IDOR` / `UNAUTH` / `LEAK` / `HARDCODE` / `SSRF` / `UPLOAD` / `BRUTE` / `BACKDOOR` / `PATH`
- **动作**：
  - `FIX`——已自动修复，说明"发现了什么 → 已做了什么"
  - `REJECT`——拒绝按原需求实现，说明"为什么不能做 → 提供的安全替代方案"
  - `WARN`——代码本身安全，但部署/配置层面有风险，给出建议

只对真实识别到的风险标记，不要过度标记；每个风险点只标一次。

**示例：**

```
> [!WARNING] [SEC-SQLi:FIX]
> 发现：原写法将 username 拼接到 SQL，存在注入风险。
> 已修复：改用 db.prepare('... WHERE username = ?').get(username) 参数化查询。
```

## 13. 界面设计原则

**美观非常重要！** 使用现代化 UI 设计：视觉层次与留白、和谐配色、响应式布局、微交互动效、Tailwind CSS 渐变/阴影/圆角、高质量图标（Lucide React）。保持简洁，确保可读性。

**修改页面标题：** 必须将 `index.html` 中的 `<title>` 标签修改为与应用主题相符的中文名称。例如：`<title>待办清单</title>`。禁止保留默认的 `Vite + React App`。

## 14. 图片上传规范

**用户上传的图片必须在前端使用 Canvas API 压缩，压缩后 ≤ 2MB。**

- 选择图片后、上传前压缩（仅降低 JPEG quality，保持原始尺寸）
- 逐步降低 quality（从 0.9 开始）直到满足大小要求
- 注意：PNG 转 JPEG 会丢失透明度

## 15. 数据持久化规范

**所有需要持久化的数据必须存储在 `./data/` 目录下（平台仅备份此目录）。**

- **SQLite 数据库必须使用 `./data/database.db`**（固定路径，禁止更改）
- 上传文件、缓存文件等非数据库的持久化文件也必须放在 `./data/` 下（如 `./data/uploads/`）
- **项目运行依赖的静态数据文件（Excel、CSV、JSON 等）也必须放在 `./data/` 下**，发布后 `process.cwd()` 指向 `deploy/version-X/`，只有 `data/` 在开发和生产环境指向同一位置
- 禁止将数据存储在 `src/`、`assets/`、`dist/`、`public/` 等目录

### SQLite 使用

使用 Node.js 内置 `node:sqlite`，导入 `server/db.ts`（首次使用会自动创建 `data/` 目录和 `database.db`）：

```typescript
import db from './db';
db.exec(\`CREATE TABLE IF NOT EXISTS todos (id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL)\`);
const todos = db.prepare('SELECT * FROM todos').all();
```

### SQL 字符串值（重要）

**始终使用 `?` 参数化查询，禁止在 SQL 中拼写字符串值。** 双引号在 SQL 中表示列名，用错会报 `no such column` 错误。

```typescript
// ❌ db.prepare('... WHERE type = "income"')  // 报错
// ✅ db.prepare('... WHERE type = ?').all('income')
```

## 16. Python 依赖安装

运行环境已预装 Python3/pip3，缺少依赖时：`pip3 install --user --no-cache-dir -i https://mirrors.aliyun.com/pypi/simple <package-name>`

## 17. MCP Proxy 认证规范（访问 127.0.0.1:30001 时必读 ⚠️⚠️⚠️）

**⚠️ 注意区分两种场景：**
- **Claude agent 对话中调用 skills 脚本**：SDK 已注入 hook 自动处理 `x-ulp-token`，skills 脚本中**不需要**手动传
- **生成的项目代码中访问 127.0.0.1:30001**：没有 hook，**必须**手动携带 `x-ulp-token`，否则 Proxy 返回 401

**以下规则仅针对「生成的项目代码」场景：**

**⚠️ 最常见遗漏：必须从调用者请求的 Cookie 中获取 `liteapp_ulp_token` 作为 `x-ulp-token` header 传给 Proxy。脚手架已预置 `import { getCookie } from 'hono/cookie'`，直接在路由中使用 `getCookie(c, 'liteapp_ulp_token')` 即可。**

**禁止使用 `process.env.ULP_TOKEN` 或其他方式替代 Cookie 获取 token！token 只能从请求 Cookie 实时获取。**

### 两类 Header 的区别（⚠️ 重要，不能混淆）

`x-ulp-token` 和 skills 脚本中的业务 token 字段（如 `ulp-token`、`Cookie: ulp_token=...`）**是完全不同的东西**：

| Header | 作用 | 值 | 消费方 |
|--------|------|------|--------|
| `x-ulp-token` | Proxy 鉴权，缺失直接 401 | 用户 Cookie `liteapp_ulp_token` 的值 | 本地 Proxy（127.0.0.1:30001） |
| `ulp-token: {{ulp_token}}` 等业务字段 | 透传给后端 MCP 服务的认证参数 | `{{ulp_token}}` 占位符，Proxy 替换后转发 | 后端 MCP 服务 |

两者均需携带，**不能互相替代**。业务字段的名称和格式**必须参考对应 skill 插件的脚本代码**（如查看 `get_headers()`）。

### 核心规则（仅限项目运行时 server/ 代码）

1. **必须携带 `x-ulp-token` header**：Proxy 收到请求后校验此 header，缺失直接返回 401
2. **token 来源（唯一正确做法）**：每次从调用者请求 Cookie `liteapp_ulp_token` 实时获取，用 `getCookie(c, 'liteapp_ulp_token')` 作为 `x-ulp-token` 传给 Proxy
3. **业务 token 字段按 skill 脚本原样携带**：查看对应 skill 的请求头定义，保留其所需字段（如 `'ulp-token': '{{ulp_token}}'`）
4. **`{{ulp_token}}` 占位符**：可用于任意业务 header 值，Proxy 转发时自动替换为实际 token
5. **禁止持久化**：严禁将 token 写入文件、数据库或环境变量；内存变量暂存可以（用于定时任务）

### 示例：调用需要业务 token 的后端服务（如 ask-shein）

```typescript
// server/api.ts - 参考 skill 脚本代码，同时携带两类 header
app.post('/search', async (c) => {
  const token = getCookie(c, 'liteapp_ulp_token');
  if (!token) return c.json({ error: '缺少认证信息' }, 401);

  const res = await fetch('http://127.0.0.1:30001/rest', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'mcp-proxy-path': '/对应的后端路径',  // 参考 skill 脚本中的 API_PATH
      'x-ulp-token': token,                  // ← Proxy 鉴权（必须）
      'ulp-token': '{{ulp_token}}',          // ← 业务字段（按 skill 脚本要求保留）
    },
    body: JSON.stringify(await c.req.json()),
  });
  return c.json(await res.json());
});
```

### 示例：仅需 Proxy 鉴权的场景

```typescript
// server/api.ts - 后端服务不需要额外业务 token 时，只携带 x-ulp-token
app.get('/proxy-data', async (c) => {
  const token = getCookie(c, 'liteapp_ulp_token');
  if (!token) return c.json({ error: '缺少认证信息' }, 401);

  const res = await fetch('http://127.0.0.1:30001/api/some-endpoint', {
    headers: { 'x-ulp-token': token },
  });
  return c.json(await res.json());
});
```


## 18. 编码完成后必做校验（⚠️ 每次生成/修改代码后强制执行）

**每次完成代码编写后，必须按以下顺序逐项校验，全部通过才算完成。**

### ✅ 校验一：MCP Proxy 认证注入（仅当使用了 127.0.0.1:30001 时）

如果代码中存在向 `127.0.0.1:30001` 发起请求的逻辑，逐条确认：

- [ ] 每个请求都从当前 Hono context 实时读取 Cookie：`const token = getCookie(c, 'liteapp_ulp_token')`
- [ ] 每个请求都携带了 `'x-ulp-token': token` header
- [ ] token 未被写入文件、数据库、环境变量（禁止持久化）
- [ ] 未使用 `process.env.ULP_TOKEN` 等非 Cookie 来源（禁止）

搜索辅助（找到每处调用，确认上方有 getCookie + x-ulp-token）：
```bash
grep -rn "127.0.0.1:30001" server/ --include="*.ts"
```

### ✅ 校验二：路径合规性（相对路径）⚠️ 最高频错误，必做

**绝对路径在生产环境全部 404，无例外。** 以下 grep 任意一条有输出都必须修复，不得跳过：

```bash
grep -rEn "fetch\(["'`]/|(src|href|action)="/|https?://(localhost|127\.0\.0\.1)" src/ --include="*.ts" --include="*.tsx"
```

- [ ] 以上命令**零输出**（有输出 = 有问题，必须全部修复）
- [ ] 所有 `fetch` 使用 `./api/...` 而非 `/api/...`
- [ ] 所有静态资源（`img src`、`href` 等）使用 `./` 开头
- [ ] 无 `http://localhost`、`http://127.0.0.1` 硬编码（`server/` 中调用 30001 除外）

### ✅ 校验三：数据持久化规范

- [ ] SQLite 数据库路径必须为 `./data/database.db`（禁止改名或使用其他路径）
- [ ] SQLite 使用 Node.js 内置模块 `node:sqlite`（禁止使用 `better-sqlite3`、`sqlite3` 等第三方包）
- [ ] 上传文件、缓存等持久化文件均存放在 `./data/` 子目录下
- [ ] 无数据写入 `src/`、`dist/`、`public/` 等构建目录

搜索辅助：
```bash
grep -rn "better-sqlite3\|from 'sqlite3'" server/ --include="*.ts"
grep -rn "DatabaseSync\|database\.db" server/ --include="*.ts"
```

### ✅ 校验四：安全自检（参照 §12）

逐项确认，发现违规必须立即修复并使用 `[SEC-*:FIX]` 标签向用户说明：

- [ ] **SQL 注入**：所有 SQL 使用 `?` 参数化查询，未在 `prepare/exec` 中拼接用户输入
- [ ] **命令注入**：未使用 `exec(用户输入)`、`eval()`；如需调用系统命令，使用 `execFile`/`spawn` 传参数数组
- [ ] **越权 (IDOR)**：涉及用户数据的 API 已从 Cookie/session 取身份，未直接信任客户端传入的 `userId`/资源 ID
- [ ] **敏感信息**：日志和错误响应未输出密码、token、密钥、堆栈、SQL、文件路径
- [ ] **硬编码凭证**：源码中无 API Key、密码、AK/SK、token 等明文凭证
- [ ] **SSRF**：如代码中存在 `fetch(用户输入URL)`，必须有域名白名单，禁止 `file://` 等非 http(s) 协议；除 MCP Proxy `127.0.0.1:30001`（§17 平台预置）外，禁止访问内网 IP
- [ ] **文件上传**：如有上传逻辑，已校验扩展名 + MIME，使用随机文件名存到 `./data/` 子目录
- [ ] **XSS**：未在用户输入上使用 `dangerouslySetInnerHTML`；如确需渲染富文本，已做白名单过滤

搜索辅助：
```bash
grep -rEn "(api[_-]?key|secret|password|token)\s*[:=]\s*["'][^"']{8,}" server/ lib/ src/
grep -rEn "dangerouslySetInnerHTML" src/ --include="*.tsx"
```

### ✅ 校验五：构建验证

```bash
pnpm run build
```

- [ ] 构建**零报错**（TypeScript 类型错误、未使用变量等均需修复后重新构建）
- [ ] 如有警告，确认不影响功能后方可接受
- [ ] **构建通过是唯一的完成标准**，不允许以"运行时正常"为由跳过

