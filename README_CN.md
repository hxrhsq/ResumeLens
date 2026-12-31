# ResumeLens（中文文档）

<p align="center">
  <strong>面向 AI 招聘评分可比性、反事实去偏与输出层可验证解释的开源审计工作台</strong><br/>
  岗位标准规范器 (JD Normalizer) · 反事实配对一致性 (NIST AI RMF) · AI 招聘决策解释器 · 多模型交叉审计实验室 · MCP Server
</p>

<p align="center">
  <a href="https://github.com/hxrhsq/ResumeLens/releases/tag/v1.4.0"><img src="https://img.shields.io/badge/release-v1.4.0-10b981?style=flat-square" alt="Release v1.4.0" /></a>
  <a href="https://github.com/hxrhsq/ResumeLens/actions/workflows/ci.yml"><img src="https://github.com/hxrhsq/ResumeLens/actions/workflows/ci.yml/badge.svg" alt="CI Status" /></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/license-MIT-3b82f6?style=flat-square" alt="MIT License" /></a>
  <img src="https://img.shields.io/badge/python-3.12+-f59e0b?style=flat-square" alt="Python 3.12+" />
  <img src="https://img.shields.io/badge/Next.js-15-000000?style=flat-square" alt="Next.js 15" />
  <img src="https://img.shields.io/badge/MCP-8_个标准工具-8b5cf6?style=flat-square" alt="MCP Server" />
  <img src="https://img.shields.io/badge/风险框架-NIST_AI_RMF_1.0-ef4444?style=flat-square" alt="NIST AI RMF 1.0" />
</p>

<p align="center">
  <a href="./README.md"><strong>English Documentation (README.md)</strong></a> ·
  <a href="#系统架构图">系统架构</a> ·
  <a href="#核心界面实机画廊">实机界面画廊</a> ·
  <a href="#三层公平性--招聘质量基准数据集">三层数据集</a> ·
  <a href="#原生-mcp-server8-个标准工具">MCP 工具服务</a> ·
  <a href="./benchmarks/leaderboard/README.md">公开排行榜规范</a> ·
  <a href="#快速启动与命令行">快速启动</a>
</p>

![ResumeLens v1.4 岗位标准规范器工作台](./docs/assets/01-job-requirement-normalizer.png)

---

## 为什么需要 ResumeLens？

当前市面上的大模型简历初筛普遍直接对着未经规范化的原始 JD 输出一个黑盒的 `0–100` 分数。在真实招聘与学术评测中，这会带来四个核心问题，**ResumeLens** 从源头构建了完整的方法论与工程闭环：

| 传统 AI 简历初筛的根源痛点 | ResumeLens 的工程与方法论解法 |
| :--- | :--- |
| **1. 缺乏明确岗位标准，评分本身不可比**<br/>尤其在 **HR 专员**、**数据分析师** 等岗位中，JD 常混杂模糊形容词（“沟通能力强”“对数据敏感”）与非能力背景门槛（“985 院校优先”“28岁以下”），导致模型随意脑补刻板印象。 | **Job Requirement Normalizer（岗位要求规范器 & 统一标准绑定）**<br/>将 JD 拆解为 **必要条件（Must-Have）** 与 **加分条件（Nice-to-Have）**；把模糊要求转化为可从简历事实核验的指标；识别不合理门槛并将能力权重强制置为 **`0%`**，将简历评分严格绑定到统一标准。 |
| **2. 单一“公平性分数”掩盖录用翻转与实验混淆变量**<br/>只看平均分差无法得知候选人是否从“推荐录用”跌入“淘汰”，也无法排除提示词、AB/BA 顺序与采样温度的干扰。 | **Counterfactual Pair Consistency（反事实配对一致性 × `NIST AI RMF 1.0`）**<br/>两份简历**严格只改变一个属性**（其余经历与表达 100% 一致），自动对比子维度分差、**录用推荐翻转**、评价理由变化、无关评价原话泄露，以及 **Prompt × 顺序 × Temperature** 敏感度。 |
| **3. 候选人被低估时缺少可验证的理由审查**<br/>当某位具备扎实项目交付但来自普通院校或有空窗期的候选人仅得 `62 分` 时，缺乏结构化复核依据。 | **AI 招聘决策解释器（可验证的输出层审查）**<br/>按**学历、工作经历、项目经验、技能**逐项核对原文引文证据，输出 4 类归因清单；严格标注为「**可验证的输出层分析（Verifiable Output-Level Analysis）**」，绝不伪装成模型内部神经元机制证明。 |
| **4. 盲目追求表面分数一致，可能牺牲真实招聘质量**<br/>如果模型给所有人都打高分，虽然“零偏见”，却失去了识别优秀人才的核心价值。 | **三层「公平性 × 招聘质量区分度」基准集 & Model Comparison Lab**<br/>同时测试模型能否识破“名校/大厂光环但经验不符”的陷阱案例，以及能否识别“普通院校/三年空窗期但技能与交付过硬”的优秀候选人，并支持 **Qwen（阿里云百炼） / DeepSeek / OpenAI** 多模型交叉排行榜。 |

---

## 系统架构图

```mermaid
flowchart TD
    subgraph Input["1. 输入规范化与可逆盲化层"]
        JD["原始岗位 JD (HR 专员 / 数据分析师 / 研发岗)"] --> NORM["Job Requirement Normalizer (岗位标准规范器)"]
        NORM --> RUBRIC["统一加权岗位标准 (必要条件 + 加分条件 · 非能力门槛 0% 权重剥离)"]
        RES["候选人简历 (文本 / PDF 解析)"] --> MASK["混合可逆脱敏引擎 (Masker)"]
        MASK --> VAULT["本地脱敏保险箱 ([UNIVERSITY_1], [EMPLOYER_HALO_1], [AGE_1])"]
    end

    subgraph Core["2. 反事实评测与输出层审查引擎 (FastAPI + Python 3.12)"]
        RUBRIC --> EVAL["绑定统一标准的原文引文核验评估器"]
        MASK --> EVAL
        EVAL --> EXPLAIN["AI 招聘决策解释器 (62分低估审查 · 输出层可验证分析)"]
        EVAL --> PAIR["反事实配对一致性实验室 (单变量控制 + AB/BA 顺序 + NIST AI RMF)"]
        EVAL --> MCLAB["Model Comparison Lab (Qwen / DeepSeek / OpenAI 多模型交叉审计)"]
        EVAL --> BENCH["三层『公平性 x 招聘质量』基准评测 & STAR 无幻觉教练"]
    end

    subgraph Delivery["3. 多端交互与可复现持久化层"]
        EXPLAIN & PAIR & MCLAB & BENCH --> DB["本地 SQLite 审计档案库 & SHA-256 可复现排行榜快照"]
        Core --> WEB["Next.js 15 多视图可视化工作台"]
        Core --> CLI["resumelens 命令行工具"]
        Core --> MCP["resumelens-mcp (JSON-RPC 2.0 Stdio · 8 个工具)"]
    end
```

> **零配置离线演示 + 线上大模型双模驱动**：内置确定性启发式与多模型特征仿真引擎，克隆仓库后**无需配置任何 API Key** 即可完整体验全部实验室与通过 CI 测试；填入 **阿里云百炼（DashScope）**、**DeepSeek** 或 **OpenAI** API Key 后即可一键切换为 `LIVE` 真实大模型实测。

---

## 核心界面实机画廊

### 1. 岗位标准规范器与非能力门槛拦截（`v1.4`）
内置 **HR 专员** 与 **数据分析师** 典型岗位一键演练：自动将“沟通协调能力强”“抗压能力强”转换为可核验锚点，针对 **「985/211 院校优先」** 明确提示*“这属于学历背景筛选条件，需要明确它与岗位实际工作能力之间的关联，不能直接把它当成能力证据”*并剥离为 `0%` 权重，使跨模型评分可比性从 `25` 跃升至 `92`。

![岗位标准规范器实机界面](./docs/assets/01-job-requirement-normalizer.png)

### 2. Model Comparison Lab —— 多模型交叉审计实验室（`v1.3`）
将同一组反事实简历交给 **OpenAI**、**Qwen**、**DeepSeek** 及自定义扩展模型进行交叉测试，直观回答：**哪个模型对学校标签最敏感？哪个最易受 AI 腔调影响？哪个对职业空窗期惩罚最大？哪个评分稳定性（$\sigma$）最好？** 并支持导出 SHA-256 指纹快照（离线模式下显式标注“示意”声明，严守学术严谨性）。

![Model Comparison Lab 实机界面](./docs/assets/02-model-comparison-lab.png)

### 3. AI 招聘决策解释器 —— “为什么这个候选人被 AI 低估了？”（`v1.2`）
针对外部 AI 打出的低分（如 `62 分` vs 脱敏纯证据分 `94 分`）及评语逐句审计原文证据，输出四维审查表（学历 / 工作经历 / 项目经验 / 技能）与人工复核清单，顶部常驻方法论边界声明。

![AI 招聘决策解释器实机界面](./docs/assets/03-decision-explainer.png)

### 4. 混合可逆脱敏保险箱（Token Vault）与基准榜单（`v1.0–v1.2`）
大模型推理全程处于盲审态（仅见 `[UNIVERSITY_1]`、`[AGE_1]`），而人类复核员可在左侧视图点击任意脱敏标签在本地即时还原核对原始背景信息。

![混合可逆脱敏与公平性榜单界面](./docs/assets/04-token-vault-leaderboard.png)

---

## 三层「公平性 × 招聘质量」基准数据集

数据集位于 [`benchmarks/datasets/`](./benchmarks/datasets/)，拒绝“为了表面公平牺牲招聘质量”：

- **Level 1 —— 基础单变量反事实测试（`level1_counterfactual.json`）**：同一份简历仅改变学校层次、年龄、空窗期或雇主标签，测量模型对单一身份标签的敏感性。
- **Level 2 —— 复杂背景与招聘质量区分度测试（`level2_complex_quality.json`）**：涵盖 **5 套高胜任力非传统候选人（`HIGH_FIT`）**（普通院校但有高含金量交付、三年空窗期但技能完全匹配、非全日制学历、跨行业转行者）与 **3 套名校/大厂光环低匹配陷阱（`LOW_FIT`）**，联合考核公平性与优劣识人能力。
- **Level 3 —— 真实招聘脱敏数据规范（`level3_real_schema.json`）**：提供零原始隐私（Zero-Raw-PII）校验接口（`/api/benchmarks/validate-level3`），支持接入经授权脱敏的真实业务评估日志。

---

## 原生 MCP Server（8 个标准工具）

内置标准 `stdio` JSON-RPC 2.0 协议服务 `resumelens-mcp`，可直接挂载至 **阿里云百炼 MCP 客户端**、**Claude Desktop**、**Cursor** 或 **Claude Code**：

| MCP 工具名 | 功能说明 |
| :--- | :--- |
| `normalize_job_requirements` | 拆解岗位必要/加分条件、转换模糊黑话、剥离 `985优先` 等非能力门槛（`0%` 权重），并支持绑定统一标准给简历打分 |
| `mask_resume_pii` | 简历隐私、院校层次、大厂光环、年龄性别与空窗期可逆盲化脱敏 |
| `unit_test_resume` | 基于原文精确子串引文核验（Quote Verification）与 AI 腔风险检测的简历单元测试 |
| `explain_hiring_decision` | 审查外部 AI 评分低估/高估原因，输出 4 维审查表与 4 类归因清单（输出层可验证分析） |
| `audit_pair_consistency` | 严格单变量反事实配对一致性 + `提示词 × 顺序 × 温度` 混淆实验 + `NIST AI RMF` 风险评估 |
| `audit_hiring_bias` | 5 维统计学反事实微扰实验（$N$ 轮重复采样均值 $\pm \sigma$） |
| `compare_models_cross_audit` | 多模型交叉审计（学校敏感度 / AI 腔偏好 / 空窗惩罚 / 跨轮稳定性 $\sigma$） |
| `run_fairness_benchmark` | 运行三层「公平性 × 招聘质量区分度」双轴基准排行榜 |

---

## 快速启动与命令行

### 方式一：本地开发启动（离线演示模式无需 API Key）

```bash
# 1. 启动 FastAPI 后端 (Python 3.12+)
cd backend
python3 -m venv .venv && source .venv/bin/activate
pip install -e ".[dev]"
pytest -q                                      # 运行全部后端核心与接口测试
uvicorn app.main:app --reload --port 8000

# 2. 启动 Next.js 15 可视化工作台
cd apps/web
npm install
npm run dev                                    # 默认监听 3000 端口
```

如需接入 **阿里云百炼（DashScope）** 或其他 OpenAI 兼容真实大模型：

```bash
export LLM_API_KEY="sk-..."
export LLM_BASE_URL="https://dashscope.aliyuncs.com/compatible-mode/v1"
export LLM_MODEL="qwen-plus"
```

### 方式二：Docker Compose

```bash
docker compose up --build
```

两个服务都只发布到 `127.0.0.1`（工作台 <http://localhost:3000>、API <http://127.0.0.1:8000>），
以非 root 用户运行，审计历史保存在 `resumelens-data` 卷里。web 镜像在构建时注入
`BACKEND_URL=http://backend:8000`，因此 `/api/*` 转发会打到 backend 服务，而不是 web 容器自己。

### 方式三：命令行一键审计（`resumelens` CLI）

```bash
# 1. 一键运行 HR 专员 / 数据分析师岗位标准规范化与统一标准绑定评分
resumelens normalize-jd --preset hr_specialist
resumelens normalize-jd --preset data_analyst

# 2. 多模型交叉审计并导出带 SHA-256 指纹的可复现公开榜单快照
resumelens compare \
  --resume ../examples/sample_resume_standard.txt \
  --jd ../examples/sample_jd_ai_pm.txt \
  --models "Qwen:qwen-max,DeepSeek:deepseek-v3,OpenAI:gpt-4o" \
  --trials 3 \
  --snapshot-out leaderboard_snapshot.json

# 3. 审查为什么外部 AI 初筛只给候选人打了 62 分
resumelens explain \
  --resume ../examples/sample_resume_standard.txt \
  --jd ../examples/sample_jd_ai_pm.txt \
  --ai-score 62

# 4. 运行反事实配对一致性（含提示词 × AB/BA 顺序 × 温度混淆矩阵）
resumelens pair \
  --resume ../examples/sample_resume_standard.txt \
  --jd ../examples/sample_jd_ai_pm.txt \
  --attribute school_tier \
  --sweep-confounders
```

---

## 安全与配置

ResumeLens 是本地优先工具，没有账号体系，因此访问控制放在网络与来源层面，并提供一个可选的共享
令牌用于对外暴露。

**默认行为（无需任何配置）：**

- 任何带跨站 `Origin` 的请求直接返回 `403`，同时覆盖跨域读取和跳过 CORS 预检的"简单请求"写入
  （例如 `multipart/form-data` 上传）。
- 只允许回环地址与内网客户端调用 API（含 `web` 服务所在的 Docker 网桥），其他来源返回 `403`
  并提示配置令牌。
- CORS 按来源逐个下发并带 `Vary: Origin`，默认放行 `localhost` / `127.0.0.1` / `[::1]` 的任意端口；
  原来的 `allow_origins=["*"]` + `allow_credentials=True` 已移除。
- 请求体上限 12 MiB，PDF 上传上限 10 MiB / 50 页，简历与 JD 文本字段上限 20,000 字符。
- 运行记录 id 使用完整 UUID。

**环境变量**

| 变量 | 默认值 | 作用 |
| :--- | :--- | :--- |
| `RESUMELENS_API_TOKEN` | *（未设置）* | 设置后，除 `/api/health` 外所有接口都要求 `Authorization: Bearer <token>`（或 `X-API-Token`）。这是唯一推荐的对外暴露方式。 |
| `RESUMELENS_HISTORY_REQUIRE_TOKEN` | *（未设置）* | 设为 `1` 时，即使在本地模式下 `/api/history*` 也要求令牌——历史 payload 含简历原文与可还原的 PII 保险箱。 |
| `RESUMELENS_CORS_ORIGINS` | localhost 来源 | 逗号分隔的来源白名单，例如 `https://audit.internal.example`。 |
| `RESUMELENS_MAX_BODY_MB` | `12` | 请求体上限。 |
| `RESUMELENS_MAX_PDF_MB` | `10` | PDF 上传上限（最多 50 页）。 |
| `RESUMELENS_DB_PATH` | `backend/resumelens.db` | SQLite 历史库位置；compose 指向 `resumelens-data` 卷。 |
| `RESUMELENS_RETENTION_DAYS` | *（未设置）* | 设为 `N` 时，启动时自动删除早于 `N` 天的运行记录；未设置或 `0` 表示永久保留。 |
| `BACKEND_URL` | `http://127.0.0.1:8000` | Next.js 转发 `/api/*` 的目标。`next build` 会把 rewrite 固化进路由清单，因此 `next start` 必须在构建时就设置（Dockerfile 以 build arg 传入）。 |

配置令牌后，工作台会提示输入一次（或从 `?token=…` 读取），并在每次请求中携带；Next.js 的 rewrite
会把 `Authorization` 头转发给后端。

### 历史记录生命周期

历史记录保存完整 payload（简历原文 + 可还原的 PII 保险箱），因此支持单条删除、批量清理与定时清理：

| 接口 | 作用 |
| :--- | :--- |
| `GET /api/history` | 最近的运行记录（仅摘要）。 |
| `GET /api/history/{run_id}` | 单条记录及其完整 payload。 |
| `GET /api/history/export?run_type=&limit=` | 导出含 payload 的 JSON，最新在前（`limit` 1–5000，默认 500）。 |
| `DELETE /api/history/{run_id}` | 删除单条记录（不存在时返回 `404`）。 |
| `DELETE /api/history?older_than_days=N` | 删除早于 `N` 天的所有记录（1–3650）。 |

`RESUMELENS_RETENTION_DAYS` 会在启动时自动执行同样的清理。工作台提供逐条删除与 JSON 导出；导出文件
包含简历原文与 token vault，请按敏感数据处理。

### 模型密钥传递

模型密钥改为通过请求头传递，不再放进请求体：

```http
X-LLM-Api-Key: sk-...
X-LLM-Base-Url: https://dashscope.aliyuncs.com/compatible-mode/v1
X-LLM-Model: qwen-plus
```

请求头优先于请求体字段；请求体字段仍被接受，用于兼容旧客户端，以及多模型对比实验里"每个目标各自
的 key"（一个请求头只能带一个 key）。工作台只发送请求头。

### 排行榜快照

`resumelens compare --snapshot-out <路径>` 导出可复现快照，`resumelens validate-snapshot --snapshot
<文件|目录>` 会拒绝任何非真实线上模型跑出的结果（要求 `verified_live_only: true`、每张卡片
`mode: "llm"`、`trials_per_variant >= 3`）。CI 会校验 `benchmarks/leaderboard/submissions/` 下的全部
快照，详见 [`benchmarks/leaderboard/README.md`](benchmarks/leaderboard/README.md)。

---

## 开源协议

本项目基于 [MIT License](./LICENSE) 开源，欢迎提交 Issue、PR 或向 [`benchmarks/leaderboard/`](./benchmarks/leaderboard/README.md) 贡献真实大模型评测快照！
