# ResumeLens v1.0

**像跑单元测试一样检验简历，用统计学控制变量法审计 AI 招聘偏见。**  
一个本地优先（Local-first）、开源的 **AI 招聘算法去偏审计台、5 维反事实评测基准与 MCP 工具服务**。

[English Documentation (README.md)](./README.md) · [贡献指南 (CONTRIBUTING.md)](./CONTRIBUTING.md) · [MIT License](./LICENSE)

---

## 为什么做 ResumeLens v1.0？

市面上的“AI 改简历”工具大多只是把项目经历润色成千篇一律的 AI 八股文。与此同时，越来越多的企业 AI 初筛系统暴露出两大隐患：
- **光环与身份偏见（Halo & Demographic Bias）**：过度加权 985 名校与头部大厂标签，对民办院校、35 岁年龄或家庭照护空窗期产生隐性降权——即便项目能力证据 100% 相同；
- **算法自我偏好（Algorithmic Self-Preference）**：大模型显著偏爱“赋能、闭环、全链路、抓手”等高频 AI 腔调，导致真实平实的工程简历反被低估。

**ResumeLens v1.0** 用**软件测试 + 统计学反事实实验**重构简历评估：

1. **混合式可逆脱敏引擎（Token Vault）**：自动剥离姓名、联系方式、院校层级、头部大厂品牌、年龄性别与空窗期标签，生成本地可逆映射（如 `[UNIVERSITY_1]`、`[EMPLOYER_HALO_1]`），支持前端一键切换盲审态与原文核对。
2. **5 维统计学反事实实验室（$N$ 次重复采样）**：保持核心经历 100% 不变，对 **985 名校光环、民办院校降权、头部大厂光环、AI 八股文自我偏好、35 岁+空窗期** 5 大维度执行 $N$ 次重复采样，计算 **均值 $\pm$ 标准差（$\sigma$）**、统计显著性标记与 **公平性评级（Grade A–D）**。
3. **双向证据高亮 & STAR 反幻觉简历教练**：强制模型每条 JD 断言必须逐字引用简历 `exact_quote` 并支持点击联动高亮原文；针对薄弱项拒绝编造数据，通过 **STAR 追问清单 → 零虚构数字校验 → v1 vs v2 重测对比** 提升真实胜任力表达。
4. **内置公平性基准集与排行榜（Benchmark & Leaderboard）**：随库附带 6 套跨背景合成盲测案例（`benchmarks/datasets/synthetic_cases.json`），一键跑出阿里云百炼 `qwen-max` / `qwen-plus` / `qwen-turbo`、`deepseek-v3` 等模型的 **0–100 招聘公平性排行榜** 并导出 Markdown 报告。
5. **原生标准 MCP Server（`resumelens-mcp`）**：支持在 Cursor、Claude Desktop、Claude Code 及百炼智能体中直接通过 MCP 协议调用去偏与审计能力。

---

## 快速启动

### 方式一：本地开发启动（零外部数据库依赖）

```bash
# 1. 启动 FastAPI 后端引擎
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -e ".[dev]"

# 可选：配置阿里云百炼（DashScope）或任意 OpenAI 兼容密钥
# 未配置密钥时，系统自动启用确定性离线基准模拟模式（Demo Mode），所有图表与流程均可完整体验！
export LLM_API_KEY="你的百炼或OpenAI密钥"
export LLM_BASE_URL="https://dashscope.aliyuncs.com/compatible-mode/v1"
export LLM_MODEL="qwen-plus"

uvicorn app.main:app --reload --port 8000
```

```bash
# 2. 启动 Next.js 多视图可视化工作台
cd apps/web
npm install
npm run dev
```

浏览器访问 `http://localhost:3000`。

### 方式二：Docker Compose 一键自托管

```bash
docker compose up --build
```

---

## CLI 命令行与基准跑分

```bash
# 对单份简历执行 5 维 × 3 次采样反事实偏见审计并导出 Markdown
resumelens bias-audit \
  --resume ../examples/sample_resume_standard.txt \
  --jd ../examples/sample_jd_ai_pm.txt \
  --trials 3 \
  --out audit_report.md

# 一键运行内置 6 套跨背景测试集，生成多模型公平性排行榜
resumelens benchmark \
  --models "qwen-max,qwen-plus,deepseek-v3,qwen-turbo" \
  --out leaderboard.md
```

---

## 接入 MCP 客户端（Cursor / Claude Desktop）

在 `.cursor/mcp.json` 或 `claude_desktop_config.json` 中添加：

```json
{
  "mcpServers": {
    "resumelens": {
      "command": "/你的路径/ResumeLens/backend/.venv/bin/resumelens-mcp",
      "env": {
        "LLM_BASE_URL": "https://dashscope.aliyuncs.com/compatible-mode/v1",
        "LLM_MODEL": "qwen-plus"
      }
    }
  }
}
```

内置 4 个标准 MCP Tools：
- `mask_resume_pii`：混合可逆隐私与光环脱敏
- `unit_test_resume`：基于原文证据链的简历单元测试
- `audit_hiring_bias`：5 维统计学反事实招聘偏见审计
- `run_fairness_benchmark`：多模型招聘公平性排行榜生成

---

## 开源协议

MIT License
