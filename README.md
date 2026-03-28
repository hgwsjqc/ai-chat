# AI Chat

全栈对话应用：**Vite + React** 前端，**NestJS + LangChain + Prisma** 后端。支持主对话（DeepSeek）、高德地图 MCP、基于 Milvus 的 RAG 知识库、TTS、PDF/PPTX 提取与 Skills 编排。

---

## 功能概览

| 模块 | 说明 |
|------|------|
| **聊天** | DeepSeek 对话；可选「地图 MCP」与「知识库 RAG」**二选一** |
| **认证** | 手机号注册 / 登录，JWT；RAG 与偏好需登录 |
| **RAG** | 上传 UTF-8 `.txt` → 切块 → 嵌入 → **Zilliz/Milvus**；元数据与默认文档在 **PostgreSQL** |
| **我的 / 偏好** | 查看默认知识库文档，跳转 RAG 管理 |
| **工具** | PDF / PPTX 入口；依赖本地 `third_party/hgwsjqc-skills` 与 Python 提取脚本 |
| **Skills** | `POST /api/skills/run` 按 SKILL.md 编排，DeepSeek 规划调用 |
| **TTS** | 服务端 TTS（可配置）；未配置时前端使用浏览器 `speechSynthesis` |

---

## 技术栈

- **前端**：React 19、React Router 7、Tailwind CSS 4、Vite 8  
- **后端**：NestJS 10、Prisma 5、PostgreSQL、**@zilliz/milvus2-sdk-node**  
- **AI**：@langchain/*、DeepSeek、OpenAI 兼容嵌入（如 DashScope `text-embedding-v3`）  
- **MCP**：高德地图（需 `AMAP_MAPS_API_KEY`）

---

## 架构说明

```
浏览器 (Vite dev, /api → 代理到 3000)
    ↓
NestJS /api 前缀
    ├── /api/auth          注册、登录
    ├── /api/chat          对话（MCP / RAG / 普通）
    ├── /api/rag           上传 txt、文档列表、默认文档（需 JWT）
    ├── /api/preferences   用户默认知识库
    ├── /api/tts           朗读
    ├── /api/documents     PDF/PPTX 文本提取
    ├── /api/skills        Skills 执行与产物下载
    └── …
PostgreSQL (Prisma)：users、documents、user_preferences
Milvus / Zilliz：向量集合（如 ai_chat_txt_chunks）
```

嵌入接口（DashScope/OpenAI 等）**仅用于生成向量**；**不要**把 Zilliz 的 HTTPS 地址填进 `EMBEDDING_BASE_URL`。

---

## 环境要求

- **Node.js** 18+（推荐 20+）
- **PostgreSQL**（可用本项目 `docker-compose.yml`）
- **Python 3**（PDF/PPTX 提取：`pip install -r api/requirements-extract.txt`）
- **Milvus** 或 **Zilliz Cloud**（RAG 必需）
- 各云厂商 **API Key**（见下文环境变量）

---

## 快速开始

### 1. 克隆与依赖

```bash
cd ai-chat
```

**后端**（若遇 peer 依赖冲突可加 `--legacy-peer-deps`）：

```bash
cd api
npm install
```

**前端**：

```bash
cd web
npm install
```

### 2. 启动 PostgreSQL

```bash
# 在 ai-chat 根目录
docker compose up -d
```

默认：`postgres` / `9120`，库名 `ai_chat`，端口 `5432`。可按需修改 `docker-compose.yml` 与下文 `DATABASE_URL`。

### 3. 环境变量

复制示例文件并编辑：

```bash
copy api\.env.example api\.env
```

**必填（核心聊天）**

| 变量 | 说明 |
|------|------|
| `DEEPSEEK_API_KEY` | DeepSeek API Key |
| `DATABASE_URL` | PostgreSQL 连接串，如 `postgresql://postgres:9120@localhost:5432/ai_chat` |
| `JWT_SECRET` | 生产环境务必设为强随机字符串 |

**RAG 必填**

| 变量 | 说明 |
|------|------|
| `MILVUS_ADDRESS` | Zilliz Serverless HTTPS 或 `host:port` |
| `MILVUS_TOKEN` | 云端集群 Token（本地可空） |
| `EMBEDDING_API_KEY` | 嵌入用 Key（与 rag_book 一致可用 DashScope `sk-...`） |
| `EMBEDDING_BASE_URL` | 如 `https://dashscope.aliyuncs.com/compatible-mode/v1` |
| `EMBEDDING_MODEL` | 如 `text-embedding-v3` 或 `text-embedding-3-small` |
| `MILVUS_VECTOR_DIM` | **必须与嵌入模型输出维度一致**（如 `text-embedding-v3` 常用 `1024`） |

**可选**

| 变量 | 说明 |
|------|------|
| `AMAP_MAPS_API_KEY` | 聊天「地图 MCP」 |
| `DEEPSEEK_BASE_URL` / `DEEPSEEK_MODEL` | 默认已指向 DeepSeek |
| `MILVUS_COLLECTION_NAME` | 集合名，默认 `ai_chat_txt_chunks` |
| `CORS_ORIGIN` | 多个前端源逗号分隔；未设则允许 localhost 5173–5176 |
| `PORT` | API 端口，默认 `3000` |

完整说明见 **`api/.env.example`**。

### 4. 数据库与 Prisma

在 **`api`** 目录执行（需 PostgreSQL 已启动且 `DATABASE_URL` 正确）：

```bash
cd api
npm run prisma:generate
npm run db:setup
```

- `db:setup`：若库不存在则创建库名 + `prisma db push` 同步表结构  
- 仅建库：`npm run db:ensure`  
- 若本地曾用旧表结构导致 **P2022**，开发环境可执行 `npx prisma db push --force-reset`（**会清空数据**），再重新注册账号

### 5. 启动服务

**终端 1 — API**

```bash
cd api
npm run start:dev
```

成功时控制台：`API http://localhost:3000/api`

**终端 2 — 前端**

```bash
cd web
npm run dev
```

浏览器访问终端输出的地址（默认 `http://localhost:5173`；端口被占用时会自动递增）。前端将 `/api` 代理到 `http://127.0.0.1:3000`。

### 6. 首次使用 RAG

1. 打开 **登录** 页注册手机号并登录  
2. 进入 **RAG**，上传 `.txt`，等待切块与向量写入完成  
3. 将某文档 **设为默认**  
4. 在 **聊天** 页打开 **知识库 (RAG)** 开关（与「地图 MCP」互斥）

上传文件保存在 `api/uploads/txt/`。

---

## PDF / PPTX 与 Skills

1. **安装 Python 依赖**（在 `api` 目录）：

```bash
pip install -r requirements-extract.txt
```

2. **拉取上游 skills 仓库**（含 `SKILL.md`）：

```bash
node scripts/install-skills.mjs
```

生成路径：`third_party/hgwsjqc-skills/skills/pdf`、`.../pptx`。使用须遵守上游 LICENSE。

3. 可选环境变量：`PYTHON_PATH`、`SKILLS_REPO_PATH`（见 `api` 内文档与代码）。

工具页通过 **Skills** 接口：`POST /api/skills/run`（`skill`、`message`、可选 `file`），生成物：`GET /api/skills/artifacts/:name`。

---

## 常用脚本

| 位置 | 命令 | 说明 |
|------|------|------|
| `api` | `npm run start:dev` | 开发热重载 |
| `api` | `npm run build` | 编译 `dist` |
| `api` | `npm run start:prod` | 生产 `node dist/main`（需先 build） |
| `api` | `npm run prisma:generate` | 生成 Prisma Client |
| `api` | `npm run db:setup` | 建库 + `db push` |
| `web` | `npm run dev` | Vite 开发 |
| `web` | `npm run build` | 生产构建到 `web/dist` |

---

## 目录结构

```
ai-chat/
├── api/                    # NestJS 后端
│   ├── prisma/             # schema.prisma
│   ├── scripts/            # ensure-ai-chat-db.mjs、Python 提取脚本等
│   ├── src/                # 模块：auth、chat、rag、milvus、preferences、…
│   └── uploads/            # txt、skills 输出等（勿提交敏感文件）
├── web/                    # Vite + React
│   └── src/
├── scripts/
│   └── install-skills.mjs  # 克隆 hgwsjqc/skills
├── third_party/            # install-skills 后生成，默认不提交
├── docker-compose.yml      # PostgreSQL
├── README.md               # 本文件
└── agent.md                # 产品/实现说明（若存在）
```

---

## 常见问题

| 现象 | 处理 |
|------|------|
| 前端 502 / 无法连接后端 | 确认 `api` 已 `start:dev` 且监听 3000；防火墙未拦截 |
| `ECONNREFUSED 127.0.0.1:3000` | 同上 |
| `EADDRINUSE :3000` | 关闭占用 3000 的旧进程后再启动 API |
| Prisma **P2022** | 表结构与代码不一致；执行 `npm run db:setup` 或开发环境 `prisma db push --force-reset`（**会清空库**） |
| `prisma generate` **EPERM**（Windows） | 关闭占用 Prisma 引擎的 `node`/`nest` 进程再执行 |
| RAG **MODEL_NOT_FOUND / 404** | `EMBEDDING_BASE_URL` 与 `EMBEDDING_MODEL` 须为同一提供商；不要把 Zilliz 地址当嵌入 Base URL |
| Milvus 维度错误 | `MILVUS_VECTOR_DIM` 与嵌入模型维度一致；改维度后可能需重建集合 |
| CORS | 前端若不在 5173–5176，在 `api/.env` 设置 `CORS_ORIGIN` |

---

## 生产部署提示

- 设置强 `JWT_SECRET`，使用 HTTPS  
- `web`：`npm run build`，用 Nginx 等托管 `dist`，并将 `/api` 代理到后端  
- `api`：`npm run build` 后 `NODE_ENV=production` 运行 `node dist/main`  
- 勿将 `.env`、密钥提交到版本库

---

## 许可证

本项目未统一声明开源许可证；`third_party` 内上游仓库遵循其各自 LICENSE。
