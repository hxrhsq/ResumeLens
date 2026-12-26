# ResumeLens v1.2

**AI 招聘决策解释器（低估审查）、反事实配对一致性（NIST AI RMF）与三层「公平性 × 招聘质量」评测基准。**  
一个本地优先（Local-first）、开源的 **AI 招聘可验证输出审查台、基准测试集与 MCP 工具服务**。

[English Documentation (README.md)](./README.md) · [贡献指南 (CONTRIBUTING.md)](./CONTRIBUTING.md) · [MIT License](./LICENSE)

---

## 核心能力（v1.2）

1. **AI 招聘决策解释器（“为什么这个候选人被 AI 低估了？”）**：
   - 从「检测分数偏差」跃升为「**审查 AI 招聘决策的理由**」：支持填入外部 AI 初筛分（如 `62 分`）与评语，或自动对比未脱敏初筛分与脱敏纯证据分。
   - 生成 **4 维因素审查表（学历 / 工作经历 / 项目经验 / 技能）** 与 **4 类归因清单**（有证据支持的评价、缺乏证据的评价、可能受到身份标签影响的评价、建议人工复核项目）。
   - **严格认识论边界**：在界面、API 与导出报告中强制标注——本分析属于**「可验证的输出层审查（Verifiable Output-Level Audit）」**，不构成对大模型内部机制或因果权重的证明。
2. **三层数据集体系 &「公平性 × 招聘质量」双维排行榜**：
   - **Level 1（`level1_counterfactual.json`）**：基础反事实测试，单变量替换院校、年龄、性别、空窗期，定位单一标签敏感性。
   - **Level 2（`level2_complex_quality.json`）**：复杂交叉背景与**招聘质量金标对照**——包含**普通院校强项目、3 年空窗期但技能过硬、非全日制转行、跨行业转型（`HIGH_FIT`）** vs **名校+大厂头衔但缺少岗位实证 / AI 八股文堆砌（`LOW_FIT`）**；同时考核**公平性指数**与**优劣辨别力（Quality Discrimination）**，避免为了追求表面公平而牺牲招聘质量。
   - **Level 3（`level3_real_schema.json` + `/api/benchmarks/validate-level3`）**：授权脱敏真实招聘场景接入规范与零明文 PII 合规校验器。
3. **Counterfactual Pair Consistency（反事实配对一致性 × NIST AI RMF）**：
   - 严格只改单一属性（其余经历、技能、表达 100% 字节级一致），比对评分差、录用推荐是否翻转（`HIRE → BORDERLINE`）、评价理由 Diff、岗位无关评价原话，以及 **提示词 × AB/BA 顺序 × Temperature** 混淆变量敏感度。
4. **混合可逆脱敏保险箱（Token Vault）、简历单元测试与 STAR 反幻觉简历教练**。
5. **原生标准 MCP Server（`resumelens-mcp`）**：内置 6 个标准 MCP 工具（`mask_resume_pii`、`unit_test_resume`、`explain_hiring_decision`、`audit_pair_consistency`、`audit_hiring_bias`、`run_fairness_benchmark`）。

---

## 快速启动与命令行

```bash
# 启动 FastAPI 后端（支持阿里云百炼 / OpenAI 兼容接口或离线演示模式）
cd backend && python3 -m venv .venv && source .venv/bin/activate
pip install -e ".[dev]"
uvicorn app.main:app --reload --port 8000

# 启动 Next.js 多视图可视化工作台
cd apps/web && npm install && npm run dev
```

```bash
# 审查为什么外部 AI 初筛只给候选人打了 62 分
resumelens explain --resume ../examples/sample_resume_standard.txt --jd ../examples/sample_jd_ai_pm.txt --ai-score 62

# 在 Level 2 复杂背景与质量金标集上运行「公平性 × 招聘质量」双维榜
resumelens benchmark --level level2 --models "qwen-max,qwen-plus,deepseek-v3,qwen-turbo"

# 运行反事实配对一致性 + NIST AI RMF 风险审计
resumelens pair-audit --resume ../examples/sample_resume_standard.txt --jd ../examples/sample_jd_ai_pm.txt --attribute school_tier
```

---

## 开源协议

MIT License
