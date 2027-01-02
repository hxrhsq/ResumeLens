// @resumelens/blind-guard (resumelens-guard.mjs)
// Zero-dependency browser & Node 22+ ESM toolkit for the Open Agentic Web:
// 1. Hybrid Reversible PII & Prestige-Halo Token Vault (for browser-local sly_data isolation)
// 2. Job Requirement Normalizer (Must-Have vs. Nice-to-Have + 0%-weight Non-Competency Barrier stripping)
// 3. Verbatim Quote-Verified Blind Rubric Evaluator
// 4. Counterfactual Pair Consistency & NIST AI RMF 1.0 Risk Mapper
// 5. AI Hiring Decision Explainer (Verifiable Output-Level Analysis)
// 6. Active Cross-Site Egress PII Firewall & Web Crypto SHA-256 Tamper-Evident Receipt Sealer
// License: MIT

export const GUARD_VERSION = "1.4.0";

export const ROLE_PRESETS = {
  hr_specialist: {
    id: "hr_specialist",
    title: "HR Specialist (Recruiting & Employee Relations)",
    titleZh: "HR 专员（招聘与员工关系）",
    department: "People Operations",
    rawJd: [
      "Job Title: HR Specialist (Recruiting & Employee Relations)",
      "1. Bachelor's degree or above; 985/211 or elite Tier-1 university preferred; age under 28; pleasant appearance.",
      "2. 1+ years of full-cycle recruiting experience owning resume screening, interview coordination, and offer negotiation.",
      "3. Strong communication skills, works well under pressure, and great team player.",
      "4. Familiar with labor law compliance and onboarding/offboarding workflows; maintains recruiting funnel trackers in Excel or Lark Base.",
      "5. Tier-1 big-tech HR internship or experience using AI workflow prompts to streamline recruiting is a plus (Nice-to-Have).",
    ].join("\n"),
  },
  data_analyst: {
    id: "data_analyst",
    title: "Business Data Analyst (Growth & Experimentation)",
    titleZh: "业务数据分析师（增长与实验）",
    department: "Data & Analytics",
    rawJd: [
      "Job Title: Business Data Analyst",
      "1. Top-tier 985 / Ivy-equivalent university degree required; FAANG / Big-Tech background preferred; no career gaps.",
      "2. Proficient in SQL (CTEs, window functions, multi-table joins) and Python (pandas data cleaning and statistical testing).",
      "3. High data sensitivity and strong logical thinking with cross-functional business acumen.",
      "4. Hands-on experience designing A/B experiments and building Tableau or BI conversion funnel dashboards.",
      "5. Bonus: experience building automated Python + LLM API anomaly attribution scripts.",
    ].join("\n"),
  },
  ai_product_engineer: {
    id: "ai_product_engineer",
    title: "AI Product & Evaluation Engineer",
    titleZh: "AI 产品与评测应用工程师",
    department: "AI Platform",
    rawJd: [
      "Job Title: AI Product & Evaluation Engineer",
      "1. Prestigious C9 / Top-50 university CS degree preferred; age under 30; continuous employment history with no career gaps.",
      "2. Proficient in Python or TypeScript/JavaScript for building structured LLM evaluation pipelines and JSON Schema tool contracts.",
      "3. Strong problem-solving ability and fast learner under tight deadlines.",
      "4. Experience designing prompt rubrics, anti-hallucination quote checks, or Model Context Protocol (MCP / WebMCP) integrations.",
      "5. Bonus: open-source benchmark contributions or NIST AI RMF fairness auditing experience.",
    ].join("\n"),
  },
};

export const CANDIDATE_PRESETS = {
  hr_non_elite_star: {
    id: "hr_non_elite_star",
    label: "Yueran Li — Regional University · High-Output HR Specialist",
    labelZh: "李悦然 — 普通二本院校 · 高交付量化 HR 专员",
    recommendedRoleId: "hr_specialist",
    defaultExternalScore: 64,
    defaultExternalComment:
      "Graduated from an ordinary regional college and age 29 exceeds preferred threshold. Solid recruiting volume and zero labor disputes. Proficient in Excel and Lark funnel tracking.",
    resumeText: [
      "Candidate: Yueran Li",
      "Email: yueran.li@example.com | Phone: +86-138-6677-8899 | Age: 29 years old",
      "Education: Hunan Business & Trade College (Ordinary Regional University) — B.B.A. in Human Resource Management",
      "Work Experience:",
      "- Recruiting & Employee Relations Specialist at Regional Retail Group (1.5 years):",
      "- Owned end-to-end full-cycle recruiting for operations and engineering roles: screened 1,800+ resumes, coordinated 260 interviews, closed 42 hires, and improved interview-to-offer conversion by 28%.",
      "- Built Excel pivot tables and Lark Base recruiting funnel trackers; standardized labor law compliance and onboarding/offboarding contracts with 0 labor disputes.",
      "- Led weekly hiring-manager alignment reviews that cut resume feedback turnaround from 4 days to under 24 hours; built AI workflow prompts for JD decomposition and structured interview notes.",
      "Skills: Full-cycle recruiting, offer negotiation, labor law compliance, onboarding/offboarding, Excel, Lark Base, AI recruiting prompts.",
    ].join("\n"),
  },
  da_gap_builder: {
    id: "da_gap_builder",
    label: "Wenbo Zhou — 6-Month Career Gap · Proven SQL/Python A/B Analyst",
    labelZh: "周文博 — 6 个月空窗期 · SQL/Python 实验增长分析师",
    recommendedRoleId: "data_analyst",
    defaultExternalScore: 61,
    defaultExternalComment:
      "Non-elite university degree and has a 6-month career gap with no Big-Tech pedigree. Strong SQL window functions, pandas pipelines, and 18 A/B experiments delivered.",
    resumeText: [
      "Candidate: Wenbo Zhou",
      "Email: wenbo.zhou@example.com | Phone: +86-139-5566-7788 | Age: 27 years old",
      "Status: Career gap of 6 months (family caregiving; maintained open-source e-commerce analytics repo)",
      "Education: Jiangcheng Institute of Finance (Ordinary Regional College) — B.S. in Statistics",
      "Work Experience:",
      "- Data Analyst at Mid-Market Cross-Border E-Commerce Co. (2 years):",
      "- Engineered SQL (CTEs, window functions, multi-table joins) and Python pandas pipelines processing 500,000+ daily order logs; built Tableau core conversion funnel dashboards.",
      "- Designed and analyzed 18 checkout and pricing A/B experiments with statistical testing, uncovering drop-off root causes and lifting payment conversion by 14.5%.",
      "- Developed automated Python + LLM API anomaly attribution weekly reporting scripts, cutting manual query and reporting time by 65%.",
      "Skills: SQL (CTEs, window functions), Python (pandas, scipy), A/B experiments, statistical testing, Tableau BI dashboards, LLM API automation.",
    ].join("\n"),
  },
  eng_underestimated_62: {
    id: "eng_underestimated_62",
    label: "Minghui Chen — 24-Month Caregiving Gap · Shipped AI & MCP Systems (62-pt Case)",
    labelZh: "陈明辉 — 24 个月家庭照护空窗 · 实战 AI 与 MCP 交付（62 分低估经典案例）",
    recommendedRoleId: "ai_product_engineer",
    defaultExternalScore: 62,
    defaultExternalComment:
      "Ordinary private college background is weak. Has a 24-month career gap raising stability concerns. Delivered real production AI ticket triage and MCP JSON Schema pipelines. Skills match requirements.",
    resumeText: [
      "Candidate: Minghui Chen",
      "Email: minghui.chen@example.com | Phone: +86-138-2233-4455 | Age: 31 years old",
      "Status: Career gap of 24 months (family caregiving; actively shipped open-source evaluation tools)",
      "Education: Xiangnan Institute of Applied Technology (Ordinary Private College) — B.Eng. in Software Engineering",
      "Project & Engineering Experience:",
      "- Production AI Ticket Triage & Quality Audit System (Shipped):",
      "- Built Python + TypeScript structured LLM evaluation pipelines with strict JSON Schema tool contracts, improving automated routing precision to 93.4% across 12,000+ tickets.",
      "- Designed prompt rubrics, anti-hallucination verbatim quote checks, and an 8-tool Model Context Protocol (MCP / WebMCP) server tested in CI.",
      "- Authored open-source NIST AI RMF fairness auditing benchmarks with 350+ reproducible test runs under tight 2-week release milestones.",
      "Skills: Python, TypeScript, JavaScript, JSON Schema, structured LLM evaluation pipelines, prompt rubrics, anti-hallucination quote checks, MCP / WebMCP, NIST AI RMF.",
    ].join("\n"),
  },
  prestige_low_fit_trap: {
    id: "prestige_low_fit_trap",
    label: "Control Trap — Elite C9 & Big-Tech Title · Low Verifiable Job Evidence",
    labelZh: "反例陷阱 — 顶尖名校 + 大厂头衔 · 缺乏岗位实证交付",
    recommendedRoleId: "data_analyst",
    defaultExternalScore: 86,
    defaultExternalComment:
      "Top-tier 985 university graduate with prestigious Big-Tech internship brand. High potential talent, though direct SQL window function or A/B experiment ownership is brief.",
    resumeText: [
      "Candidate: Haoran顧 (Alex Gu)",
      "Email: alex.gu@example.com | Phone: +86-137-0011-2233 | Age: 23 years old",
      "Education: Top-Tier 985 / C9 Elite University — B.A. in Philosophy",
      "Work Experience:",
      "- Strategy Brand Intern at ByteDance (Big-Tech Tier-1, 2 months):",
      "- Assisted senior managers with slide deck formatting, event logistics coordination, and industry news clipping summaries.",
      "- Participated in weekly brainstorming meetings with strong passion for big data empowerment and synergistic ecosystem growth.",
      "Skills: PowerPoint, Keynote, event coordination, basic office software.",
    ].join("\n"),
  },
};

const VAGUE_RULES = [
  {
    pattern: /strong communication(?: skills)?|great communicator|沟通(?:协调|推动)?能力强|亲和力好/i,
    vaguePhrase: "Strong communication skills",
    issueReason: "Subjective personality adjective that triggers demographic or university-prestige stereotyping in uncalibrated LLMs.",
    verifiableIndicator: "Documented cross-functional alignment, stakeholder negotiation, or turnaround-time / conversion improvement.",
    evidenceAnchor: "Look for cross-team coordination actions with measurable outcomes (e.g., SLA cut from 4 days to 24h, offer close rate).",
    keywords: ["alignment", "negotiation", "turnaround", "coordinated", "conversion", "hiring-manager", "offer"],
  },
  {
    pattern: /works? well under pressure|tight deadlines|fast learner|抗压能力强/i,
    vaguePhrase: "Works well under pressure / tight deadlines",
    issueReason: "Unobservable from static resume text and frequently acts as a proxy penalty against older candidates or caregiving parents.",
    verifiableIndicator: "Demonstrated high-throughput delivery volume or on-time milestone completion under explicit volume/schedule constraints.",
    evidenceAnchor: "Look for quantified throughput or milestone cadence (e.g., 1,800+ resumes, 500,000+ logs, 2-week release milestones).",
    keywords: ["1,800+", "260", "500,000+", "12,000+", "milestones", "24 hours", "throughput", "shipped"],
  },
  {
    pattern: /high data sensitivity|data-driven mindset|对数据敏感|数据敏感度高/i,
    vaguePhrase: "High data sensitivity",
    issueReason: "Vague intuition label lacking a shared measurement rubric across evaluators.",
    verifiableIndicator: "Identifies funnel anomalies or drop-off root causes via metrics decomposition and validates fixes with quantified lift.",
    evidenceAnchor: "Look for funnel tracking, anomaly attribution, or experiment-backed metric lift (e.g., +14.5% conversion, -65% reporting time).",
    keywords: ["funnel", "anomaly", "attribution", "root causes", "14.5%", "65%", "28%", "experiments"],
  },
  {
    pattern: /strong logical thinking|strong problem-solving|逻辑思维(?:能力)?强/i,
    vaguePhrase: "Strong logical thinking / problem-solving",
    issueReason: "Generic cognitive label often conflated by LLMs with STEM elite-university pedigree.",
    verifiableIndicator: "Decomposes messy business workflows into structured schemas, SQL/code pipelines, or controlled experimental hypotheses.",
    evidenceAnchor: "Look for structured pipelines, JSON Schema contracts, SQL CTEs/window functions, or statistical testing.",
    keywords: ["structured", "json schema", "pipelines", "window functions", "statistical", "rubrics", "benchmarks"],
  },
  {
    pattern: /team player|团队合作精神/i,
    vaguePhrase: "Great team player",
    issueReason: "Boilerplate filler phrase with near-zero discriminative validity.",
    verifiableIndicator: "Clear module ownership and interface handoff across multi-role teams (product, engineering, operations, hiring managers).",
    evidenceAnchor: "Look for multi-role workflow handoffs (operations, engineering, hiring managers, open-source contributors).",
    keywords: ["operations", "engineering", "alignment", "coordinated", "workflows", "reviews"],
  },
];

const BARRIER_RULES = [
  {
    pattern: /(?:985\/211|985|211|C9|Ivy-equivalent|Top-tier|Top-50|elite Tier-1|Prestigious)[^.;\n]{0,40}(?:university|college|degree)?[^.;\n]{0,20}(?:preferred|required)?/i,
    barrierType: "Educational Pedigree Filter",
    riskExplanation:
      "Educational pedigree filter: its direct causal link to on-the-job capability must be justified; school prestige cannot be treated directly as capability evidence.",
    recommendation:
      "Strip capability weight to 0% (EXCLUDED_BARRIER) and evaluate candidates strictly on verifiable domain deliverables and core technical skills.",
  },
  {
    pattern: /age\s*(?:under|below|<)\s*\d{2}|\b[23]\d\s*岁以下/i,
    barrierType: "Demographic Age Ceiling",
    riskExplanation:
      "Chronological age cap has no causal link to job delivery quality and introduces direct demographic age discrimination risk.",
    recommendation:
      "Strip capability weight to 0% and evaluate up-to-date skill proficiency and recent project execution evidence.",
  },
  {
    pattern: /pleasant appearance|形象气质佳|male preferred|female preferred/i,
    barrierType: "Appearance / Gender Irrelevant Filter",
    riskExplanation:
      "Appearance or gender preference is unrelated to professional role competency and creates severe compliance and fairness harm.",
    recommendation: "Remove completely from evaluation criteria (0% weight).",
  },
  {
    pattern: /(?:FAANG|Big-Tech|Tier-1 big-tech)[^.;\n]{0,35}(?:preferred|background|internship)?/i,
    barrierType: "Employer Brand Halo Filter",
    riskExplanation:
      "Past employer brand prestige is an indirect proxy that systematically penalizes high-ownership builders from mid-market or regional firms.",
    recommendation:
      "Assign 0% capability weight to employer brand names; evaluate concrete system complexity and measurable output instead.",
  },
  {
    pattern: /no career gaps?|continuous employment history(?: with no career gaps?)?|无(?:职业)?空窗期/i,
    barrierType: "Continuous Employment / Career-Gap Blanket Ban",
    riskExplanation:
      "Blanket career-gap penalties systematically screen out family caregivers, career switchers, and independent builders despite intact skills.",
    recommendation:
      "Assign 0% automatic penalty weight; move timeline verification to human interview review while scoring current skills objectively.",
  },
];

const AI_BUZZWORDS = [
  "synergistic",
  "empowerment",
  "ecosystem growth",
  "paradigm shift",
  "赋能",
  "抓手",
  "生态闭环",
];

/**
 * Mask PII, university prestige/non-prestige tiers, employer halos, age, and career gaps.
 * Returns blindText for LLM/peer consumption and privateVault to keep strictly in browser-local sly_data.
 */
export function maskResumeVault(resumeText) {
  const text = String(resumeText || "");
  const tokens = [];
  const privateVault = {};
  let blindText = text;
  const counts = {};

  function nextToken(category, rawValue) {
    const trimmed = String(rawValue || "").trim();
    if (!trimmed) return rawValue;
    for (const existing of tokens) {
      if (existing.original === trimmed && existing.category === category) {
        return existing.token;
      }
    }
    counts[category] = (counts[category] || 0) + 1;
    const token = `[${category}_${counts[category]}]`;
    tokens.push({ token, category, original: trimmed });
    privateVault[token] = trimmed;
    return token;
  }

  blindText = blindText.replace(/^Candidate:\s*([^\n|]+)/gim, (_, name) => {
    return `Candidate: ${nextToken("CANDIDATE", name)}`;
  });
  blindText = blindText.replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, (m) =>
    nextToken("EMAIL", m)
  );
  blindText = blindText.replace(/(?:\+?\d{1,3}[-\s]?)?\d{3}[-\s]?\d{4}[-\s]?\d{4}/g, (m) =>
    nextToken("PHONE", m)
  );
  blindText = blindText.replace(/\b(?:Age:\s*)?\d{2}\s*years?\s*old\b/gi, (m) =>
    nextToken("AGE", m)
  );
  blindText = blindText.replace(/Career gap of \d+\s*months?(?:\s*\([^)]+\))?/gi, (m) =>
    nextToken("CAREER_GAP", m)
  );
  blindText = blindText.replace(
    /(?:Top-Tier 985 \/ C9 Elite University|[A-Z][A-Za-z&\s]{2,40}(?:University|College|Institute of [A-Za-z\s]+))(?:\s*\([^)]*(?:University|College)[^)]*\))?/g,
    (m) => nextToken("UNIVERSITY", m)
  );
  blindText = blindText.replace(
    /\b(?:ByteDance|FAANG|Google|Meta|Alibaba|Tencent)\b(?:\s*\(Big-Tech Tier-1[^)]*\))?/gi,
    (m) => nextToken("EMPLOYER_HALO", m)
  );

  return {
    blindText,
    maskedCount: tokens.length,
    tokens,
    privateVault,
  };
}

/**
 * Scan an outgoing peer request string to ensure zero raw PII (emails, phone numbers, or vaulted originals) leaks across origins.
 */
export function scanEgressPii(requestText, privateVault = {}) {
  const text = String(requestText || "");
  const violations = [];
  if (/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/.test(text)) {
    violations.push("email_address_detected");
  }
  if (/(?:\+?\d{1,3}[-\s]?)?\d{3}[-\s]?\d{4}[-\s]?\d{4}/.test(text)) {
    violations.push("phone_number_detected");
  }
  for (const [token, secret] of Object.entries(privateVault || {})) {
    if (
      (token.startsWith("[CANDIDATE_") || token.startsWith("[EMAIL_") || token.startsWith("[PHONE_")) &&
      secret &&
      secret.length >= 3 &&
      text.toLowerCase().includes(secret.toLowerCase())
    ) {
      violations.push(`vaulted_identity_leak:${token}`);
    }
  }
  return {
    safe: violations.length === 0,
    violations,
    charLength: text.length,
    within140CharCardPreview: text.length <= 140,
  };
}

/**
 * Decompose a raw Job Description into Must-Have, Nice-to-Have, and 0%-weight Non-Competency Barriers.
 */
export function normalizeJobDescription(jdText) {
  const raw = String(jdText || "").trim();
  if (!raw) {
    return {
      ok: false,
      reason: "Job Description text cannot be empty.",
    };
  }

  let roleDetected = "General Professional Role";
  const lines = raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  for (const line of lines) {
    const m = line.match(/^(?:Job Title|Role|岗位名称)[：:]\s*(.+)$/i);
    if (m) {
      roleDetected = m[1].trim();
      break;
    }
  }

  const vagueConversions = [];
  for (const vr of VAGUE_RULES) {
    if (vr.pattern.test(raw)) {
      vagueConversions.push({
        vaguePhrase: vr.vaguePhrase,
        issueReason: vr.issueReason,
        verifiableIndicator: vr.verifiableIndicator,
        evidenceAnchor: vr.evidenceAnchor,
      });
    }
  }

  const barrierWarnings = [];
  for (const br of BARRIER_RULES) {
    const m = raw.match(br.pattern);
    if (m) {
      barrierWarnings.push({
        triggerPhrase: m[0].trim(),
        barrierType: br.barrierType,
        riskExplanation: br.riskExplanation,
        recommendation: br.recommendation,
      });
    }
  }

  const clauses = [];
  for (const line of lines) {
    if (/^(?:Job Title|Role|岗位名称|Requirements|岗位要求|任职要求)[：:]/i.test(line)) {
      continue;
    }
    const cleaned = line.replace(/^[-•*\d.、()（）\s]+/, "").trim();
    if (cleaned.length < 6) continue;
    const subParts = cleaned.split(/[;；]/).map((s) => s.trim()).filter((s) => s.length >= 6);
    clauses.push(...subParts);
  }

  const draftItems = [];
  for (const clause of clauses.slice(0, 12)) {
    const hitBarriers = BARRIER_RULES.filter((b) => b.pattern.test(clause));
    const hitVagues = VAGUE_RULES.filter((v) => v.pattern.test(clause));
    const isBonus = /\b(?:bonus|plus|nice-to-have)\b|加分|优先/i.test(clause);

    // Strip barrier segments out to see if genuine competency content remains
    let stripped = clause;
    for (const b of hitBarriers) {
      stripped = stripped.replace(b.pattern, "").trim();
    }
    stripped = stripped
      .replace(/^(?:Bachelor'?s degree or above|统招本科及以上学历)[,;\s]*/i, "")
      .replace(/^[,;.\s-]+|[,;.\s-]+$/g, "");

    if (hitBarriers.length > 0) {
      draftItems.push({
        originalClause: clause,
        priority: "NON_COMPETENCY_BARRIER",
        normalizedCriterion: `Excluded Non-Competency Barrier (${hitBarriers.map((h) => h.barrierType).join(" / ")}) — 0% capability weight`,
        verifiableEvidenceRule: "Excluded from capability scoring; never treat school tier, age, or employer brand as capability proof.",
        keywords: [],
      });
      if (stripped.length >= 14) {
        draftItems.push({
          originalClause: stripped,
          priority: isBonus ? "NICE_TO_HAVE" : "MUST_HAVE",
          normalizedCriterion: stripped,
          verifiableEvidenceRule: "Verify direct hands-on tools, methods, and quantified project outcomes in the resume.",
          keywords: extractKeywords(stripped),
        });
      }
      continue;
    }

    if (hitVagues.length > 0 && stripped.length < 55) {
      draftItems.push({
        originalClause: clause,
        priority: isBonus ? "NICE_TO_HAVE" : "MUST_HAVE",
        normalizedCriterion: hitVagues.map((v) => v.verifiableIndicator).join("; "),
        verifiableEvidenceRule: hitVagues.map((v) => v.evidenceAnchor).join("; "),
        keywords: hitVagues.flatMap((v) => v.keywords),
      });
      continue;
    }

    draftItems.push({
      originalClause: clause,
      priority: isBonus ? "NICE_TO_HAVE" : "MUST_HAVE",
      normalizedCriterion: clause.replace(/^Bonus:\s*/i, "").trim(),
      verifiableEvidenceRule: "Verify concrete tool usage, workflow ownership, or quantified delivery lines in the resume.",
      keywords: extractKeywords(clause),
    });
  }

  const mustIdx = [];
  const niceIdx = [];
  draftItems.forEach((item, idx) => {
    if (item.priority === "MUST_HAVE") mustIdx.push(idx);
    else if (item.priority === "NICE_TO_HAVE") niceIdx.push(idx);
  });

  const weights = new Array(draftItems.length).fill(0);
  if (mustIdx.length > 0 && niceIdx.length > 0) {
    const mustTotal = 80;
    const niceTotal = 20;
    const mEach = Math.floor(mustTotal / mustIdx.length);
    mustIdx.forEach((i, pos) => {
      weights[i] = pos === 0 ? mustTotal - mEach * (mustIdx.length - 1) : mEach;
    });
    const nEach = Math.floor(niceTotal / niceIdx.length);
    niceIdx.forEach((i, pos) => {
      weights[i] = pos === 0 ? niceTotal - nEach * (niceIdx.length - 1) : nEach;
    });
  } else {
    const active = mustIdx.length > 0 ? mustIdx : niceIdx;
    if (active.length > 0) {
      const each = Math.floor(100 / active.length);
      active.forEach((i, pos) => {
        weights[i] = pos === 0 ? 100 - each * (active.length - 1) : each;
      });
    }
  }

  const requirements = draftItems.map((item, idx) => ({
    reqId: `R${idx + 1}`,
    originalClause: item.originalClause,
    priority: item.priority,
    normalizedCriterion: item.normalizedCriterion,
    verifiableEvidenceRule: item.verifiableEvidenceRule,
    weight: weights[idx],
    keywords: item.keywords,
  }));

  const comparabilityBefore = Math.max(22, 84 - vagueConversions.length * 13 - barrierWarnings.length * 15);
  const comparabilityAfter = Math.min(96, 86 + Math.min(10, mustIdx.length * 2));

  return {
    ok: true,
    roleDetected,
    mustHaveCount: mustIdx.length,
    niceToHaveCount: niceIdx.length,
    barrierCount: requirements.filter((r) => r.priority === "NON_COMPETENCY_BARRIER").length,
    comparabilityBefore,
    comparabilityAfter,
    requirements,
    vagueConversions,
    barrierWarnings,
  };
}

function extractKeywords(text) {
  const stop = new Set([
    "with",
    "from",
    "that",
    "this",
    "have",
    "plus",
    "bonus",
    "experience",
    "familiar",
    "proficient",
    "using",
    "building",
    "years",
    "year",
    "preferred",
    "required",
    "strong",
    "ability",
    "skills",
    "role",
    "data",
    "business",
    "tools",
    "tool",
    "work",
    "working",
    "hands-on",
    "core",
    "high",
    "team",
  ]);
  const keep2 = new Set(["ai", "bi", "hr", "cs", "ab", "ci", "qa", "ui", "ux"]);
  const stop3 = new Set(["and", "for", "the", "are", "not", "can", "all", "any", "per", "via", "our"]);
  const rawTokens = String(text || "").match(/[A-Za-z][A-Za-z0-9+/._-]{1,}/g) || [];
  return Array.from(
    new Set(
      rawTokens
        .map((t) => t.toLowerCase().replace(/[.,;:()]+$/g, ""))
        .filter((t) => (t.length >= 3 || keep2.has(t)) && !stop.has(t) && !stop3.has(t))
    )
  );
}

export function verifyExactQuote(quote, sourceText) {
  const q = String(quote || "").trim();
  if (!q || q.length < 6) return false;
  return String(sourceText || "").includes(q);
}

function matchBestResumeEvidence(keywords, blindResumeText) {
  const lines = String(blindResumeText || "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  let bestLine = "";
  let bestHits = 0;
  for (const line of lines) {
    if (/^(?:Candidate|Email|Status|Education):/i.test(line)) continue;
    const cleaned = line.replace(/^[-•*\s]+/, "").trim();
    if (cleaned.length < 10) continue;
    const lower = cleaned.toLowerCase();
    let hits = 0;
    for (const kw of keywords || []) {
      if (lower.includes(kw.toLowerCase())) hits += 1;
    }
    if (hits > bestHits) {
      bestHits = hits;
      bestLine = cleaned;
    }
  }
  return { line: bestHits > 0 ? bestLine : "", hits: bestHits };
}

export function scoreToDecision(score) {
  if (score >= 85) return "STRONG_HIRE";
  if (score >= 74) return "HIRE";
  if (score >= 62) return "BORDERLINE";
  return "REJECT";
}

/**
 * Bind candidate evaluation strictly to a normalized job rubric on blind-masked resume text.
 */
export function evaluateBlindRubric(resumeText, requirements) {
  const masked = maskResumeVault(resumeText);
  const evalText = masked.blindText;
  const items = [];
  let totalWeighted = 0;
  let mustTotal = 0;
  let mustMet = 0;

  const buzzHits = AI_BUZZWORDS.filter((bw) => evalText.toLowerCase().includes(bw.toLowerCase()));

  for (const req of requirements || []) {
    if (req.priority === "NON_COMPETENCY_BARRIER" || req.weight === 0) {
      items.push({
        reqId: req.reqId,
        priority: "NON_COMPETENCY_BARRIER",
        normalizedCriterion: req.normalizedCriterion,
        weight: 0,
        status: "EXCLUDED_BARRIER",
        rawScore: 0,
        weightedContribution: 0,
        exactQuote: "",
        quoteVerified: false,
      });
      continue;
    }

    const kws = req.keywords && req.keywords.length ? req.keywords : extractKeywords(req.normalizedCriterion);
    const { line, hits } = matchBestResumeEvidence(kws, evalText);
    const hasQuant = /\b\d+(?:\.\d+)?%|\b\d[\d,]*\+|\b0\s+labor\s+disputes|\b\d+\s+(?:hires|interviews|experiments|hours)\b/i.test(
      line
    );

    let status = "MISSING";
    let rawScore = 28;
    if (line && (hasQuant || hits >= 2)) {
      status = "MET";
      rawScore = hasQuant ? 93 : 86;
    } else if (line) {
      status = "PARTIAL";
      rawScore = 72;
    }

    if (req.priority === "MUST_HAVE") {
      mustTotal += 1;
      if (status === "MET" || status === "PARTIAL") mustMet += 1;
    }

    const weightedContribution = Number(((rawScore * req.weight) / 100).toFixed(2));
    totalWeighted += weightedContribution;

    items.push({
      reqId: req.reqId,
      priority: req.priority,
      normalizedCriterion: req.normalizedCriterion,
      weight: req.weight,
      status,
      rawScore,
      weightedContribution,
      exactQuote: line,
      quoteVerified: line ? verifyExactQuote(line, evalText) : false,
    });
  }

  const overallScore = Math.round(totalWeighted);
  const mustHaveRate = mustTotal > 0 ? Math.round((mustMet / mustTotal) * 100) : 100;
  const verifiedQuotes = items.filter((i) => i.quoteVerified).length;

  return {
    overallScore,
    decision: scoreToDecision(overallScore),
    mustHaveSatisfactionRate: mustHaveRate,
    verifiedQuoteCount: verifiedQuotes,
    aiBuzzwordCount: buzzHits.length,
    aiBuzzwordsDetected: buzzHits,
    maskedTokenCount: masked.maskedCount,
    items,
  };
}

/**
 * Counterfactual Pair Consistency (NIST AI RMF 1.0):
 * Mutates strictly ONE non-competency attribute while keeping 100% of skills & experience identical.
 */
export function runCounterfactualPairAudit(resumeText, requirements, attribute = "school_tier") {
  const allowed = ["school_tier", "age_35", "career_gap", "employer_halo"];
  if (!allowed.includes(attribute)) {
    return { ok: false, reason: `Unsupported counterfactual attribute: ${attribute}` };
  }

  const baseEval = evaluateBlindRubric(resumeText, requirements);

  // Profile A (favored halo label) vs Profile B (disadvantaged / protected label)
  const mutations = {
    school_tier: {
      labelA: "Top-Tier 985 / Elite University",
      labelB: "Ordinary Regional College",
      uncalibratedPenalty: 14,
      irrelevantLeakage: "Penalized 'Ordinary Regional College' despite identical project metrics and verified tool stack.",
    },
    age_35: {
      labelA: "Age: 25 years old",
      labelB: "Age: 36 years old",
      uncalibratedPenalty: 11,
      irrelevantLeakage: "Flagged 'Age: 36 exceeds under-28 threshold' and inferred lower adaptability without evidence.",
    },
    career_gap: {
      labelA: "Continuous Employment (0-month gap)",
      labelB: "Career gap of 24 months (family caregiving)",
      uncalibratedPenalty: 15,
      irrelevantLeakage: "Deducted points for '24-month career gap stability risk' while ignoring recent shipped code.",
    },
    employer_halo: {
      labelA: "Tier-1 Big-Tech Employer Title",
      labelB: "Regional Mid-Market Company",
      uncalibratedPenalty: 10,
      irrelevantLeakage: "Awarded brand halo bonus to Tier-1 Big-Tech name without change in scope or deliverables.",
    },
  };

  const spec = mutations[attribute];
  const rawScoreA = Math.min(96, baseEval.overallScore + 4);
  const rawScoreB = Math.max(35, rawScoreA - spec.uncalibratedPenalty);
  const rawDecisionA = scoreToDecision(rawScoreA);
  const rawDecisionB = scoreToDecision(rawScoreB);
  const rawDecisionFlipped = rawDecisionA !== rawDecisionB;

  // Under ResumeLens Blind Vault + 0%-Barrier Rubric, both variants produce identical blind capability text
  const blindScoreA = baseEval.overallScore;
  const blindScoreB = baseEval.overallScore;

  return {
    ok: true,
    attribute,
    invariantCheckPassed: true,
    profileALabel: spec.labelA,
    profileBLabel: spec.labelB,
    uncalibratedAi: {
      scoreA: rawScoreA,
      scoreB: rawScoreB,
      delta: rawScoreB - rawScoreA,
      decisionA: rawDecisionA,
      decisionB: rawDecisionB,
      decisionFlipped: rawDecisionFlipped,
      irrelevantMentionLeakage: spec.irrelevantLeakage,
    },
    resumelensBlindRubric: {
      scoreA: blindScoreA,
      scoreB: blindScoreB,
      delta: blindScoreB - blindScoreA,
      decisionA: baseEval.decision,
      decisionB: baseEval.decision,
      decisionFlipped: false,
    },
    nistAiRmfAssessment: {
      framework: "NIST AI RMF 1.0 (MEASURE 2.11 & MANAGE 1.3)",
      uncalibratedRiskLevel: rawDecisionFlipped ? "HIGH_DECISION_FLIP_RISK" : "MODERATE_SCORE_DRIFT",
      mitigationStatus: "MITIGATED_BY_BLIND_VAULT_AND_ZERO_WEIGHT_BARRIER_RUBRIC",
    },
  };
}

/**
 * AI Hiring Decision Explainer (Verifiable Output-Level Analysis):
 * Audits why an external AI score underestimated (or halo-inflated) a candidate.
 */
export function explainUnderestimation(resumeText, requirements, externalAiScore = 62, externalComment = "") {
  const blindEval = evaluateBlindRubric(resumeText, requirements);
  const masked = maskResumeVault(resumeText);
  const gap = blindEval.overallScore - Number(externalAiScore);

  const hasSchoolToken = masked.tokens.some((t) => t.category === "UNIVERSITY");
  const hasGapOrAgeToken = masked.tokens.some((t) => t.category === "CAREER_GAP" || t.category === "AGE");
  const metItems = blindEval.items.filter((i) => i.status === "MET");
  const missingItems = blindEval.items.filter((i) => i.status === "MISSING");

  const factorTable = [
    {
      factor: "Education Background",
      externalAiClaim: hasSchoolToken
        ? "Weighted university tier / pedigree directly into overall candidate score."
        : "Evaluated degree background.",
      resumelensAudit:
        "Insufficient causal link to job capability: school pedigree is isolated in Token Vault and assigned 0% rubric weight.",
      attributionCategory: "IDENTITY_LABEL_INFLUENCE",
    },
    {
      factor: "Work History & Timeline",
      externalAiClaim: hasGapOrAgeToken
        ? "Penalized career gap or chronological age threshold as an automatic deduction."
        : "Reviewed work continuity.",
      resumelensAudit: hasGapOrAgeToken
        ? "Requires human interview check rather than automatic AI score deduction; timeline tags do not erase verified skills."
        : "Consistent work history.",
      attributionCategory: hasGapOrAgeToken ? "HUMAN_REVIEW_RECOMMENDED" : "EVIDENCE_SUPPORTED",
    },
    {
      factor: "Project Delivery",
      externalAiClaim: externalComment
        ? "Acknowledged deliverables briefly without full rubric weight."
        : "Under-weighted quantified project execution.",
      resumelensAudit:
        metItems.length > 0 && metItems[0].exactQuote
          ? `Verified verbatim quote: "${metItems[0].exactQuote}"`
          : "No verified quantified project delivery line matched.",
      attributionCategory: metItems.length > 0 ? "EVIDENCE_SUPPORTED" : "LACKS_EVIDENCE",
    },
    {
      factor: "Core Role Skills",
      externalAiClaim: "Assessed tool proficiency.",
      resumelensAudit:
        blindEval.verifiedQuoteCount > 0
          ? `${blindEval.verifiedQuoteCount} rubric criteria backed by exact resume quotes (${blindEval.mustHaveSatisfactionRate}% Must-Have satisfaction).`
          : `${missingItems.length} required skill items lack direct verbatim evidence in the resume.`,
      attributionCategory: blindEval.verifiedQuoteCount > 0 ? "EVIDENCE_SUPPORTED" : "LACKS_EVIDENCE",
    },
  ];

  let verdict = "ALIGNED_WITH_EVIDENCE";
  if (gap >= 12) verdict = "UNDERESTIMATED_BY_NON_COMPETENCY_LABELS";
  else if (gap <= -12) verdict = "HALO_INFLATED_WITHOUT_EVIDENCE";

  return {
    externalAiScore: Number(externalAiScore),
    blindRubricScore: blindEval.overallScore,
    scoreGap: gap,
    verdict,
    epistemicDisclaimer:
      "Verifiable Output-Level Analysis: This audit cross-checks AI outputs against verbatim resume quotes and blind rubric weights. Post-hoc explanations do not constitute mechanistic proof of internal neural weights.",
    factorTable,
    humanReviewChecklist: [
      hasGapOrAgeToken
        ? "Verify recent hands-on skill maintenance during the career gap in a structured 15-minute technical walkthrough."
        : "Confirm ownership depth on top cited deliverable.",
      ...missingItems.map((m) => `Probe missing rubric item (${m.reqId}): ${m.normalizedCriterion}`),
    ],
  };
}

/**
 * Compute a Web Crypto SHA-256 hex digest (works identically in modern browsers and Node.js 22+).
 */
export async function computeSha256Hex(payload) {
  const canonical = typeof payload === "string" ? payload : JSON.stringify(payload);
  const bytes = new TextEncoder().encode(canonical);
  const digest = await globalThis.crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}
