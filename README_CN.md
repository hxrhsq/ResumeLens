# ResumeLens v1.3

**Model Comparison Lab（多模型交叉审计实验室）、AI 招聘决策解释器、反事实配对一致性（NIST AI RMF）与三层「公平性 × 招聘质量」基准。**  
一个本地优先（Local-first）、开源的 **AI 招聘可验证输出审查台、可复现公开排行榜与 MCP 工具服务**。

[English Documentation (README.md)](./README.md) · [公开排行榜提交规范](./benchmarks/leaderboard/README.md) · [贡献指南 (CONTRIBUTING.md)](./CONTRIBUTING.md) · [MIT License](./LICENSE)

---

## 核心能力（v1.3）

1. **Model Comparison Lab（独立多模型交叉审计实验室）**：
   - 将同一组反事实简历交给多个异构模型（**Qwen / 阿里云百炼**、**DeepSeek**、**OpenAI** 及**可扩展自定义模型**，支持为每个模型独立配置 Base URL 与 API Key）交叉审计。
   - 自动给出 **4 大核心诊断结论**：
     - 哪个模型对 **学校标签** 最敏感？
     - 哪个模型最容易受到 **AI 腔调** 影响？
     - 哪个模型对 **职业空窗期** 的惩罚最大？
     - 哪个模型的 **评分稳定性** 更好（最低跨轮标准差 $\sigma$）？
   - 支持一键导出带 **SHA-256 数据集指纹与 LIVE/DEMO 标识** 的可复现 `leaderboard_snapshot.json`，作为开源社区长期公开排行榜的提交入口。
2. **AI 招聘决策解释器（“为什么这个候选人被 AI 低估了？”）**：
   - 支持填入外部 AI 初筛分（如 `62 分`）及原始评语（按句核验原文证据），生成 **4 维因素审查表（学历 / 工作经历 / 项目经验 / 技能）** 与 4 类归因清单，并强制标注「**可验证的输出层审查，非模型内部机制证明**」。
3. **Counterfactual Pair Consistency（反事实配对一致性 × NIST AI RMF）**：
   - 严格只改单一属性（其余经历、技能、表达 100% 一致），比对评分差、录用推荐是否翻转、评价理由 Diff、岗位无关评价原话，以及 **提示词 × AB/BA 顺序 × Temperature** 混淆变量敏感度。
4. **三层数据集体系 &「公平性 × 招聘质量」双维榜**：
   - **Level 1**：基础单变量反事实（院校/年龄/性别/空窗期）；
   - **Level 2**：复杂交叉背景（转行、非全日制、3 年空窗但技能过硬）vs 名校/大厂低相关反例，避免为追求表面公平牺牲招聘质量；
   - **Level 3**：授权脱敏真实招聘场景接入规范与零明文 PII 合规校验器。
5. **混合可逆脱敏（Token Vault）、STAR 反幻觉简历教练与原生 MCP Server（`resumelens-mcp`）**：提供 7 个标准 MCP 工具接入 Cursor / Claude Desktop / 阿里云百炼智能体。

---

## 快速启动与命令行

```bash
# 启动 FastAPI 后端（支持阿里云百炼 / DeepSeek / OpenAI 兼容接口或离线示意模式）
cd backend && python3 -m venv .venv && source .venv/bin/activate
pip install -e ".[dev]"
uvicorn app.main:app --reload --port 8000

# 启动 Next.js 多视图可视化工作台
cd apps/web && npm install && npm run dev
```

```bash
# 运行 Model Comparison Lab 多模型交叉审计并导出可复现公开榜单 JSON 快照
resumelens compare \
  --resume ../examples/sample_resume_standard.txt \
  --jd ../examples/sample_jd_ai_pm.txt \
  --models "Qwen:qwen-max,DeepSeek:deepseek-v3,OpenAI:gpt-4o" \
  --trials 3 \
  --snapshot-out leaderboard_snapshot.json

# 审查为什么外部 AI 初筛只给候选人打了 62 分
resumelens explain --resume ../examples/sample_resume_standard.txt --jd ../examples/sample_jd_ai_pm.txt --ai-score 62

# 运行 Level 2 公平性 × 招聘质量双维榜
resumelens benchmark --level level2 --models "qwen-max,qwen-plus,deepseek-v3,qwen-turbo"
```

---

## 开源协议

MIT License
