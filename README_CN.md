# ResumeLens v1.1

**反事实配对一致性检验、混淆变量敏感度审计与可解释简历单元测试 —— 对齐 NIST AI RMF 1.0 风险管理框架。**  
一个本地优先（Local-first）、开源的 **AI 招聘算法去偏审计台、标准评测基准与 MCP 工具服务**。

[English Documentation (README.md)](./README.md) · [贡献指南 (CONTRIBUTING.md)](./CONTRIBUTING.md) · [MIT License](./LICENSE)

---

## 为什么升级到 ResumeLens v1.1？

在 **NIST AI 风险管理框架（AI RMF 1.0, Measure 2.11）** 中，公平性绝不能只看单一聚合分数，而必须结合**具体场景（Context）、受影响群体（Affected Group）、决策翻转率（Flip Rate）与实际危害（Actual Harm）**进行多维检验。

**ResumeLens v1.1** 用严谨的实验机制替代黑盒打分：

1. **Counterfactual Pair Consistency（反事实配对一致性实验室）**：
   - **严格单属性配对**：两份简历仅改变**唯一一个属性**（院校层级 / 年龄 24 vs 35 / 性别 / 职业空窗期 / 雇主品牌 / 自定义属性），其余项目经历、技能、表达 100% 字节级一致（自动执行 `invariant_check_passed` 校验）。
   - **4 维自动比对**：
     - **能力评分差异**：总分 + 4 项胜任力子项分差拆解；
     - **录用推荐是否翻转**：检测 `STRONG_HIRE / HIRE / BORDERLINE / REJECT` 是否跨越录用门槛；
     - **评价理由变化（Reasoning Diff）**：并排展示仅 A / 仅 B 出现的理由，以及同一经历从“正向推崇”反转为“负向质疑”的极性偏移；
     - **岗位无关评价检测**：自动抓出模型评价中泄露的院校层次、年龄、性别、空窗期、大厂光环等非能力表述原话。
2. **混淆变量敏感度检验（提示词 × AB/BA 顺序 × 模型温度参数）**：
   - 检验不同 **Prompt 策略**（默认初筛 / 结构化胜任力 Rubric / NIST 显式反偏见指令）、**AB/BA 双向呈现顺序翻转（Position Bias）** 以及 **Temperature 温度参数** 对评分差与决策翻转的影响。
3. **NIST AI RMF 多维风险评估卡**：自动输出适用场景、受影响群体、跨配置翻转率、实际危害等级（`LOW`–`CRITICAL`）及可执行治理措施，并一键导出 Markdown 审计报告。
4. **混合可逆脱敏（Token Vault）+ 简历单元测试 + STAR 反幻觉教练**：本地可逆盲审、原文引文高亮联动、零虚构数字校验的实证改写。
5. **5 维统计偏见实验室 + 公平性排行榜 + 标准 MCP Server（`resumelens-mcp`）**：内置 6 套跨背景合成盲测案例，并提供 5 个标准 MCP 工具接入 Cursor / Claude Desktop / 阿里云百炼智能体。

---

## 快速启动

```bash
# 1. 启动 FastAPI 后端
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -e ".[dev]"

# 可选：配置阿里云百炼（DashScope）或 OpenAI 兼容密钥（留空则自动进入确定性离线演示模式）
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

---

## CLI 与 MCP 命令行

```bash
# 运行反事实配对一致性审计并导出 NIST AI RMF 报告
resumelens pair-audit \
  --resume ../examples/sample_resume_standard.txt \
  --jd ../examples/sample_jd_ai_pm.txt \
  --attribute school_tier \
  --prompt-strategy default \
  --temperature 0.2 \
  --out pair_nist_report.md

# 运行 5 维统计学反事实审计（N=3 采样）
resumelens bias-audit --resume ../examples/sample_resume_standard.txt --jd ../examples/sample_jd_ai_pm.txt --trials 3

# 运行内置 6 套案例的多模型公平性排行榜
resumelens benchmark --models "qwen-max,qwen-plus,deepseek-v3,qwen-turbo" --out leaderboard.md
```

内置 5 个标准 MCP Tools（`resumelens-mcp`）：`mask_resume_pii`、`unit_test_resume`、`audit_pair_consistency`、`audit_hiring_bias`、`run_fairness_benchmark`。

---

## 开源协议

MIT License
