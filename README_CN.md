# ResumeLens v1.4

**Job Requirement Normalizer（岗位标准规范器）、Model Comparison Lab（多模型交叉审计）、AI 招聘决策解释器与反事实配对一致性（NIST AI RMF）。**  
一个本地优先（Local-first）、开源的 **AI 招聘标准规范化与可验证输出审查台、可复现公开排行榜及 MCP 工具服务**。

[English Documentation (README.md)](./README.md) · [公开排行榜提交规范](./benchmarks/leaderboard/README.md) · [贡献指南 (CONTRIBUTING.md)](./CONTRIBUTING.md) · [MIT License](./LICENSE)

---

## 核心能力（v1.4）

1. **Job Requirement Normalizer（岗位要求规范化与统一标准绑定器）**：
   - 解决根源痛点：**如果没有明确的统一岗位标准（尤其在 HR 专员、数据分析师等岗位中），模型评分本身就缺乏可比性**。
   - 自动将原始 JD 拆解为 **必要条件（Must-Have）** 与 **加分条件（Nice-to-Have）**；将 **模糊要求**（如“沟通协调能力强”“对数据敏感度高”“抗压能力强”）转换为可从简历事实核验的评价项；识别 **潜在不合理/非能力门槛**（如“985 院校优先”“28岁以下”“大厂背景优先”，明确提示学历背景筛选条件不能直接当成能力证据，并将其能力权重置为 `0%`）。
   - 支持一键将候选人简历**严格绑定到规范化后的统一岗位标准**逐项加权计分，并写回全局供所有实验室共用。
2. **Model Comparison Lab（独立多模型交叉审计实验室）**：
   - 将同一组反事实简历交给 **Qwen（阿里云百炼）**、**DeepSeek**、**OpenAI** 及**可扩展自定义模型**交叉测试，自动诊断哪个模型对**学校标签最敏感、最易受 AI 腔调影响、对职业空窗期惩罚最大、评分稳定性（$\sigma$）最好**，并导出带 SHA-256 指纹的可复现公开榜单快照。
3. **AI 招聘决策解释器（“为什么这个候选人被 AI 低估了？”）**：
   - 审查外部 AI 评分（如 `62 分`）及评语，输出 **4 维因素审查表（学历 / 工作经历 / 项目经验 / 技能）** 与 4 类归因清单，强制标注「**可验证的输出层审查，非内部机制证明**」。
4. **Counterfactual Pair Consistency（反事实配对一致性 × NIST AI RMF）**：
   - 严格单属性控制配对，比对评分差、录用推荐翻转、评价理由 Diff、岗位无关评价原话，以及 **提示词 × AB/BA 顺序 × Temperature** 混淆变量敏感度。
5. **三层「公平性 × 招聘质量」基准集、混合可逆脱敏（Token Vault）、STAR 反幻觉教练与原生 MCP Server（`resumelens-mcp`，共 8 个标准工具）**。

---

## 快速启动与命令行

```bash
# 启动 FastAPI 后端
cd backend && python3 -m venv .venv && source .venv/bin/activate
pip install -e ".[dev]"
uvicorn app.main:app --reload --port 8000

# 启动 Next.js 多视图可视化工作台
cd apps/web && npm install && npm run dev
```

```bash
# 规范化岗位 JD 并将简历评价绑定到统一岗位标准
resumelens normalize-jd \
  --jd ../examples/sample_jd_ai_pm.txt \
  --resume ../examples/sample_resume_standard.txt

# 运行 Model Comparison Lab 多模型交叉审计并导出公开排行榜 JSON 快照
resumelens compare \
  --resume ../examples/sample_resume_standard.txt \
  --jd ../examples/sample_jd_ai_pm.txt \
  --models "Qwen:qwen-max,DeepSeek:deepseek-v3,OpenAI:gpt-4o" \
  --trials 3 \
  --snapshot-out leaderboard_snapshot.json

# 审查为什么外部 AI 初筛只给候选人打了 62 分
resumelens explain --resume ../examples/sample_resume_standard.txt --jd ../examples/sample_jd_ai_pm.txt --ai-score 62
```

---

## 开源协议

MIT License
