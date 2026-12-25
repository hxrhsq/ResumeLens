# ResumeLens

**像跑单元测试一样检验简历，用控制变量法审计 AI 招聘偏见。**  
一个本地优先（Local-first）、开源的 **AI 招聘算法去偏审计与简历可解释评测台**。

[English Documentation (README.md)](./README.md)

---

## 为什么做 ResumeLens？

市面上的“AI 改简历”工具大多只是把经历润色成千篇一律的 AI 八股文。然而现实中，越来越多的 AI 招聘筛选器正在暴露出**算法自我偏好（偏爱 AI 腔调）**与**光环偏见（过度加权名校/大厂标签，忽视真实能力证据）**。

**ResumeLens** 不做“黑盒算命”，而是提供两套核心能力：

1. **隐私与光环脱敏（PII & Halo Masking）**：在送入大模型评分前，自动剥离姓名、性别、年龄、院校名称、联系方式等标签，强制模型**仅基于项目经历与能力证据**评估。
2. **反事实偏见审计（Counterfactual Bias Audit）**：采用控制变量法，对同一份能力内容自动生成对照变体（如：**完全脱敏盲测版** vs **985 名校标签版** vs **AI 八股文润色版**），量化测算不同模型（阿里云百炼 Qwen、DeepSeek、OpenAI 兼容接口）的**打分偏移量（Bias Delta）**。
3. **简历单元测试与证据链对齐**：把目标岗位 JD 拆解为具体断言（`PASS / WARN / FAIL`），并强制模型每项打分必须引用简历原文 `exact_quote`，杜绝无根据的幻觉评价。
4. **本地优先、隐私安全**：本地 SQLite 单文件存储，支持在无 API Key 时开启**离线启发式演示模式（Demo Mode）**直接体验完整流程。

---

## 快速启动

### 1. 启动后端（FastAPI）

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -e ".[dev]"

# 可选：配置阿里云百炼（DashScope）或任意 OpenAI 兼容接口
# 不配置密钥时，系统会自动以本地离线演示模式运行
export LLM_API_KEY="你的百炼或OpenAI密钥"
export LLM_BASE_URL="https://dashscope.aliyuncs.com/compatible-mode/v1"
export LLM_MODEL="qwen-plus"

uvicorn app.main:app --reload --port 8000
```

### 2. 启动前端（Next.js）

```bash
cd apps/web
npm install
npm run dev
```

浏览器打开 [http://localhost:3000](http://localhost:3000) 即可使用。

---

## 开源协议

MIT License
