import { useState, useMemo } from "react";
import {
  RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis,
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  ResponsiveContainer,
} from "recharts";

// ─────────────────────────────────────────────────────────
// CONSTANTS & DATA
// ─────────────────────────────────────────────────────────

const METRICS = {
  scalability: [
    {
      id: "throughput",
      name: "Transaction Throughput",
      description:
        "Maximum transactions per second (TPS) the system can handle under peak load without degradation. Evaluated against cloud-native benchmarks for payment processing (>10k TPS) and trading platforms.",
      recommendations:
        "Implement HPA in Kubernetes with custom TPS-based metrics. Layer Redis-based caching ahead of your database and adopt PgBouncer for connection pooling. Consider async queuing (Kafka) for non-critical paths to decouple peak load from processing.",
    },
    {
      id: "elasticity",
      name: "Elastic Scale Factor",
      description:
        "Speed at which the system automatically scales up/down in response to load changes. Target: <60s scale-up for burst traffic events common in fintech (market open, month-end).",
      recommendations:
        "Deploy KEDA (Kubernetes Event-Driven Autoscaling) for sub-60-second scale response. Implement predictive autoscaling with ML-based load forecasting integrated into your CI/CD pipeline. Pre-warm instances during known high-load windows.",
    },
    {
      id: "efficiency",
      name: "Resource Efficiency",
      description:
        "Cost per transaction including compute, memory, and network overhead. Benchmarked against industry targets of <$0.001 per transaction for high-volume systems.",
      recommendations:
        "Adopt Spot/Preemptible instances for non-critical batch workloads (up to 80% savings). Deploy Vertical Pod Autoscaler (VPA) to right-size containers. Implement resource quotas per namespace and use cloud cost management tools (AWS Cost Explorer / Azure Cost Management) for continuous visibility.",
    },
    {
      id: "recovery",
      name: "Recovery Time (MTTR)",
      description:
        "Mean Time to Recovery from service failures. Industry target: MTTR < 15 minutes for Tier-1 fintech services. Directly impacts SLA compliance and regulatory reporting.",
      recommendations:
        "Implement blue-green deployments with automated rollback triggers on error-rate SLO breaches. Introduce chaos engineering (Chaos Monkey / LitmusChaos) quarterly. Configure Kubernetes liveness/readiness probes with sensible thresholds and automated runbook execution via PagerDuty Runbook Automation.",
    },
  ],
  security: [
    {
      id: "threatModeling",
      name: "Threat Modeling Coverage",
      description:
        "Percentage of identified threat vectors with documented mitigations. The paper recommends STRIDE methodology applied across all microservice boundaries, covering OWASP API Top-10 risks.",
      recommendations:
        "Adopt STRIDE threat modeling for every microservice and integrate Microsoft Threat Modeling Tool into the PR review gate. Automate SAST/DAST scanning in CI/CD. Target 100% coverage of PCI DSS Req. 6.3 threat categories before each quarterly release.",
    },
    {
      id: "encryption",
      name: "Encryption Coverage",
      description:
        "Coverage of encryption at-rest, in-transit, and in-use across all data stores and service communications. PCI DSS requires TLS 1.2+ for all cardholder data in transit.",
      recommendations:
        "Enforce mTLS for all inter-service traffic via Istio service mesh. Enable AES-256 envelope encryption for every database using cloud KMS (Azure Key Vault / AWS KMS). Audit all data flows including log aggregation and backups — these are the most commonly missed encryption gaps in fintech audits.",
    },
    {
      id: "authentication",
      name: "Authentication Strength",
      description:
        "Strength of authentication including MFA adoption rate, zero-trust verification enforcement, and token lifetime policies. Zero-trust demands continuous verification regardless of network location.",
      recommendations:
        "Implement Zero Trust with workload identity (SPIFFE/SPIRE). Enforce OAuth2/OIDC with 15-minute access token TTLs and mandate FIDO2 hardware keys for privileged access. Deploy adaptive authentication risk scoring — reject logins from anomalous geolocations or device fingerprints without step-up MFA.",
    },
    {
      id: "compliance",
      name: "Compliance Mapping",
      description:
        "Alignment with PCI DSS (Level 1), GDPR (Art. 25, 32), and SOC 2 Type II. Coverage measured as % of controls with automated evidence collection.",
      recommendations:
        "Implement compliance-as-code with Open Policy Agent (OPA) Gatekeeper enforcing PCI DSS controls as Kubernetes admission policies. Automate SOC 2 evidence collection with Drata or Vanta. Set up GDPR data lineage tracking for all PII fields and automate DSAR (Data Subject Access Request) workflows.",
    },
  ],
  operational: [
    {
      id: "observability",
      name: "Observability Depth",
      description:
        "Maturity of the three pillars: structured logging, metrics collection, and distributed tracing across all services. Target: 100% service coverage with SLO-based alerting.",
      recommendations:
        "Implement the full LGTM stack: Loki (logs), Grafana (dashboards), Tempo (traces), Mimir (metrics). Create SLO dashboards with error budget burn-rate alerts. Add business-level metrics (payment success rate, fraud catch rate) alongside technical SLIs for a complete operational picture.",
    },
    {
      id: "deployment",
      name: "Deployment Frequency",
      description:
        "CI/CD pipeline maturity, measured by deployment frequency and lead time for changes. DORA Elite performers deploy multiple times per day with <1 hour lead time.",
      recommendations:
        "Adopt GitOps with ArgoCD or Flux CD for declarative, audited deployments. Add progressive delivery via Argo Rollouts (canary + automated analysis). Implement contract testing (Pact) between services to safely increase deployment frequency without integration regressions.",
    },
    {
      id: "incidentResponse",
      name: "Incident Response Time",
      description:
        "Combined MTTD (Mean Time to Detect) + MTTR across all Tier-1 incidents. DORA Elite benchmark: MTTD < 1 hour, MTTR < 1 hour for restoration.",
      recommendations:
        "Deploy AIOps (PagerDuty AIOps / Datadog Watchdog) for alert noise reduction and automated incident correlation. Configure intelligent on-call routing with context-rich alerts. Run monthly Game Day exercises with tabletop simulations for payment system failure scenarios to reduce MTTD through practised runbooks.",
    },
    {
      id: "runbook",
      name: "Runbook Coverage",
      description:
        "Percentage of known failure scenarios with documented, tested runbooks. PCI DSS Req. 12.10 mandates incident response plans covering all cardholder data breach scenarios.",
      recommendations:
        "Build a runbook library covering the top 20 failure scenarios (database failover, certificate expiry, third-party payment gateway outage). Link runbooks directly from PagerDuty alerts. Automate runbook steps with tools like Rundeck or AWS Systems Manager Automation. Track runbook effectiveness (time-to-resolution with vs. without runbook) after each incident.",
    },
  ],
};

const ALL_METRICS = [
  ...METRICS.scalability,
  ...METRICS.security,
  ...METRICS.operational,
];

const SECTION_COLORS = {
  scalability: "#00bcd4",
  security: "#f59e0b",
  operational: "#8b5cf6",
};

const DEPLOYMENT_FEATURES = [
  {
    feature: "Auto-scaling",
    kubernetes: "HPA/VPA with custom metrics via KEDA",
    serverless: "Automatic per-request scaling to zero",
    benefit: "Dynamic resource allocation",
    k8sComplexity: 4,
    srvComplexity: 2,
    k8sCost: 3,
    srvCost: 4,
  },
  {
    feature: "Resilience",
    kubernetes: "Multi-AZ pod distribution + PodDisruptionBudgets",
    serverless: "Built-in multi-region fault tolerance",
    benefit: "High availability guarantee",
    k8sComplexity: 3,
    srvComplexity: 2,
    k8sCost: 3,
    srvCost: 4,
  },
  {
    feature: "Configuration",
    kubernetes: "ConfigMaps + encrypted Secrets + Vault injection",
    serverless: "Environment variables + Parameter Store",
    benefit: "Centralised config management",
    k8sComplexity: 3,
    srvComplexity: 2,
    k8sCost: 4,
    srvCost: 4,
  },
  {
    feature: "Network Security",
    kubernetes: "NetworkPolicies + Istio mTLS + OPA admission",
    serverless: "API Gateway + IAM resource policies",
    benefit: "Defence-in-depth networking",
    k8sComplexity: 5,
    srvComplexity: 3,
    k8sCost: 3,
    srvCost: 3,
  },
  {
    feature: "Cost Model",
    kubernetes: "Reserved/Spot capacity pricing",
    serverless: "Pay-per-execution (ms granularity)",
    benefit: "Optimised cost allocation",
    k8sComplexity: 2,
    srvComplexity: 1,
    k8sCost: 2,
    srvCost: 5,
  },
  {
    feature: "Operational Overhead",
    kubernetes: "Full cluster lifecycle management",
    serverless: "Zero infrastructure ops",
    benefit: "Reduced operational burden",
    k8sComplexity: 5,
    srvComplexity: 2,
    k8sCost: 2,
    srvCost: 5,
  },
  {
    feature: "Event Processing",
    kubernetes: "Kafka + KEDA event-driven autoscaling",
    serverless: "Native event triggers (SQS, EventBridge)",
    benefit: "Real-time event handling at scale",
    k8sComplexity: 4,
    srvComplexity: 2,
    k8sCost: 3,
    srvCost: 4,
  },
];

const WORKLOADS = [
  {
    id: "coreBanking",
    label: "Core Banking",
    k8s: 5,
    srv: 1,
    reason: "Stateful, persistent connections & strict ordering",
  },
  {
    id: "trading",
    label: "Trading Platform",
    k8s: 5,
    srv: 2,
    reason: "Ultra-low latency (<1ms) favours dedicated infra",
  },
  {
    id: "fraud",
    label: "Fraud Detection",
    k8s: 3,
    srv: 5,
    reason: "Event-driven, bursty load patterns suit serverless",
  },
  {
    id: "reconciliation",
    label: "Reconciliation",
    k8s: 4,
    srv: 3,
    reason: "Batch processing benefits from consistent resources",
  },
  {
    id: "reporting",
    label: "Monthly Reporting",
    k8s: 2,
    srv: 5,
    reason: "Infrequent execution is ideal for serverless cost model",
  },
  {
    id: "payment",
    label: "Payment Auth",
    k8s: 4,
    srv: 4,
    reason: "High availability + bursts → hybrid approach optimal",
  },
];

const SECURITY_LAYERS = [
  {
    id: "api",
    name: "API Gateway Security",
    color: "#00bcd4",
    what: "A centralised entry point that enforces authentication, rate limiting, request validation, and threat protection for all API traffic entering the fintech platform.",
    why: "APIs represent the primary attack surface in cloud-native fintech. A robust gateway prevents credential stuffing, injection attacks, and DDoS at the perimeter before requests reach internal services — reducing blast radius dramatically.",
    technologies: ["Azure API Management", "AWS API Gateway", "Kong Gateway", "OAuth2/JWT validation", "WAF integration", "DDoS protection", "Rate limiting policies"],
    compliance: ["PCI DSS Req. 6", "SOC2 CC6"],
  },
  {
    id: "defense",
    name: "Defence-in-Depth",
    color: "#f59e0b",
    what: "A multi-layered security strategy implementing distinct controls at network, application, and data layers so no single failure compromises the entire system.",
    why: "Financial systems must ensure that even a compromised layer does not expose sensitive customer data. Multiple independent barriers mean attackers must breach every layer simultaneously — making successful breaches exponentially harder.",
    technologies: ["Network segmentation", "Web Application Firewall", "IDS/IPS systems", "AES-256 data encryption", "Microsegmentation", "Istio service mesh"],
    compliance: ["PCI DSS Req. 1 & 7", "GDPR Art. 32", "SOC2 CC6-CC7"],
  },
  {
    id: "zerotrust",
    name: "Zero-Trust Architecture",
    color: "#8b5cf6",
    what: "A security model that eliminates implicit trust, requiring continuous verification of every identity — user, device, or service — regardless of network location or previous authentication.",
    why: "Traditional perimeter-based security is insufficient for cloud-native fintech where services span multiple clouds and regions. Zero-trust ensures compromised internal services cannot move laterally through the system to access payment or account data.",
    technologies: ["mTLS (mutual TLS)", "SPIFFE/SPIRE identity", "OPA (Open Policy Agent)", "Workload identity federation", "Continuous verification", "BeyondCorp principles"],
    compliance: ["PCI DSS Req. 7 & 8", "SOC2 CC6"],
  },
  {
    id: "secrets",
    name: "Secrets Management",
    color: "#10b981",
    what: "Centralised, audited storage and automatic rotation of cryptographic keys, certificates, database credentials, and API tokens with fine-grained, least-privilege access control.",
    why: "Hardcoded or long-lived secrets are among the most common fintech security vulnerabilities exploited in breaches. Centralised management with automatic rotation eliminates static credentials and provides auditable access trails essential for PCI DSS and SOC 2 compliance.",
    technologies: ["Azure Key Vault", "HashiCorp Vault", "AWS Secrets Manager", "Kubernetes Secrets encryption (KMS)", "PKI infrastructure", "Automatic certificate rotation"],
    compliance: ["PCI DSS Req. 3 & 6", "GDPR Art. 32", "SOC2 CC6"],
  },
];

const FIG1_DATA = [
  { component: "Microservices", category: 5, complexity: 4, impact: 5, security: 3 },
  { component: "Event-Driven", category: 4, complexity: 3, impact: 4, security: 3 },
  { component: "DB Sharding", category: 4, complexity: 4, impact: 3, security: 2 },
  { component: "Stateless Design", category: 4, complexity: 3, impact: 4, security: 0 },
  { component: "Zero Trust", category: 5, complexity: 3, impact: 5, security: 5 },
  { component: "Defense-in-Depth", category: 5, complexity: 4, impact: 5, security: 5 },
  { component: "Secrets Mgmt", category: 5, complexity: 3, impact: 5, security: 5 },
  { component: "API Gateway", category: 5, complexity: 4, impact: 5, security: 5 },
];

const REGIONS = {
  US: {
    name: "United States",
    regulations: ["PCI DSS", "SOC2", "CCPA"],
    color: "#00bcd4",
    checklist: [
      "PCI DSS Level 1 Service Provider certification obtained",
      "Annual penetration testing conducted and remediated",
      "Quarterly internal and external network vulnerability scans",
      "SOC 2 Type II audit completed within the last 12 months",
      "CCPA data subject rights portal live and tested",
      "Data breach notification SLA ≤72 hours documented",
      "Segregated Cardholder Data Environment (CDE) in place",
      "Payment data tokenisation implemented end-to-end",
    ],
  },
  EU: {
    name: "European Union",
    regulations: ["GDPR", "PSD2", "EBA Guidelines"],
    color: "#f59e0b",
    checklist: [
      "GDPR Data Protection Impact Assessment (DPIA) completed",
      "Data Processing Agreements signed with all sub-processors",
      "Right to erasure (Art. 17) automated workflow in place",
      "Data portability endpoints (Art. 20) implemented",
      "PSD2 Strong Customer Authentication (SCA) enforced",
      "EBA Regulatory Technical Standards compliance verified",
      "Data residency restricted to EU/EEA regions confirmed",
      "Data Protection Officer (DPO) appointed and registered",
    ],
  },
  APAC: {
    name: "Asia Pacific",
    regulations: ["MAS Guidelines", "PDPA", "APRA CPS 234"],
    color: "#8b5cf6",
    checklist: [
      "MAS Technology Risk Management Guidelines self-assessment done",
      "Cloud computing risk assessment submitted to MAS",
      "Personal Data Protection Act (PDPA) compliance verified",
      "APRA CPS 234 information security policy in place",
      "Local data residency requirements mapped per jurisdiction",
      "Cross-border data transfer controls documented",
      "Material incident reporting SLA to regulators ≤1 hour",
      "Third-party vendor risk assessment programme operational",
    ],
  },
};

// ─────────────────────────────────────────────────────────
// SHARED UI COMPONENTS
// ─────────────────────────────────────────────────────────

function ScoreGauge({ value, label, color = "#00bcd4" }) {
  const pct = Math.min(Math.max(value / 5, 0), 1);
  const radius = 40;
  const circ = Math.PI * radius;
  const dash = circ * pct;

  return (
    <div className="flex flex-col items-center">
      <svg viewBox="0 0 100 60" className="w-28 h-16">
        <path
          d="M 10 55 A 40 40 0 0 1 90 55"
          fill="none"
          stroke="#1e2d47"
          strokeWidth="9"
          strokeLinecap="round"
        />
        <path
          d="M 10 55 A 40 40 0 0 1 90 55"
          fill="none"
          stroke={color}
          strokeWidth="9"
          strokeLinecap="round"
          strokeDasharray={`${dash} ${circ}`}
        />
        <text
          x="50"
          y="50"
          textAnchor="middle"
          fill="white"
          fontSize="13"
          fontWeight="bold"
        >
          {value.toFixed(1)}
        </text>
      </svg>
      <span className="text-xs text-gray-400 text-center leading-tight">{label}</span>
    </div>
  );
}

function MaturityBadge({ score }) {
  let label, color, bg;
  if (score <= 2.5) {
    label = "Foundational"; color = "#ef4444"; bg = "rgba(239,68,68,0.12)";
  } else if (score <= 3.5) {
    label = "Developing"; color = "#f59e0b"; bg = "rgba(245,158,11,0.12)";
  } else if (score <= 4.5) {
    label = "Advanced"; color = "#3b82f6"; bg = "rgba(59,130,246,0.12)";
  } else {
    label = "Elite"; color = "#10b981"; bg = "rgba(16,185,129,0.12)";
  }
  return (
    <div
      className="inline-flex items-center gap-2 px-4 py-2 rounded-full border-2"
      style={{ backgroundColor: bg, borderColor: color }}
    >
      <span style={{ color }} className="font-bold text-lg tracking-wide">
        {label}
      </span>
      <span className="text-gray-400 text-sm">({score.toFixed(2)} / 5.0)</span>
    </div>
  );
}

function MiniBar({ value, max = 5, color }) {
  return (
    <div className="flex items-center gap-2">
      <div className="flex-1 bg-gray-700 rounded-full h-1.5">
        <div
          className="h-1.5 rounded-full transition-all duration-300"
          style={{ width: `${(value / max) * 100}%`, backgroundColor: color }}
        />
      </div>
      <span className="text-xs text-gray-400 w-3">{value}</span>
    </div>
  );
}

function Card({ children, className = "" }) {
  return (
    <div
      className={`rounded-xl border border-gray-700/60 bg-white/5 p-5 ${className}`}
    >
      {children}
    </div>
  );
}

function SectionTitle({ children, sub }) {
  return (
    <div className="mb-4">
      <h3 className="text-white font-semibold text-base">{children}</h3>
      {sub && <p className="text-gray-500 text-xs mt-0.5">{sub}</p>}
    </div>
  );
}

const TOOLTIP_STYLE = {
  backgroundColor: "#1a2540",
  border: "1px solid #374151",
  borderRadius: "8px",
  fontSize: "12px",
};

// ─────────────────────────────────────────────────────────
// METRIC SLIDER (standalone so it doesn't re-mount)
// ─────────────────────────────────────────────────────────

function MetricSlider({ metric, section, scores, setScores, tooltip, setTooltip }) {
  const color = SECTION_COLORS[section];
  return (
    <div className="mb-4">
      <div className="flex justify-between items-center mb-1">
        <div className="flex items-center gap-1.5">
          <span className="text-sm text-white font-medium">{metric.name}</span>
          <button
            className="text-gray-600 hover:text-gray-300 text-xs leading-none transition-colors"
            onMouseEnter={() => setTooltip(metric.id)}
            onMouseLeave={() => setTooltip(null)}
            aria-label="More info"
          >
            ⓘ
          </button>
        </div>
        <span style={{ color }} className="text-sm font-bold tabular-nums">
          {scores[metric.id]}/5
        </span>
      </div>
      {tooltip === metric.id && (
        <div className="bg-gray-800 border border-gray-600 rounded-lg p-2.5 text-xs text-gray-300 mb-2 leading-relaxed">
          {metric.description}
        </div>
      )}
      <input
        type="range"
        min="1"
        max="5"
        step="1"
        value={scores[metric.id]}
        onChange={(e) =>
          setScores((prev) => ({ ...prev, [metric.id]: parseInt(e.target.value) }))
        }
        className="w-full h-2 rounded-lg appearance-none cursor-pointer"
        style={{ accentColor: color }}
      />
      <div className="flex justify-between text-xs text-gray-700 mt-0.5 px-0.5">
        {[1, 2, 3, 4, 5].map((n) => (
          <span key={n}>{n}</span>
        ))}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────
// TAB 1 — ARCHITECTURE EVALUATOR
// ─────────────────────────────────────────────────────────

function Tab1ArchitectureEvaluator() {
  const initScores = {};
  ALL_METRICS.forEach((m) => (initScores[m.id] = 3));
  const [scores, setScores] = useState(initScores);
  const [tooltip, setTooltip] = useState(null);

  const scalabilityAvg = useMemo(
    () => METRICS.scalability.reduce((s, m) => s + scores[m.id], 0) / 4,
    [scores]
  );
  const securityAvg = useMemo(
    () => METRICS.security.reduce((s, m) => s + scores[m.id], 0) / 4,
    [scores]
  );
  const operationalAvg = useMemo(
    () => METRICS.operational.reduce((s, m) => s + scores[m.id], 0) / 4,
    [scores]
  );
  const overallScore = (scalabilityAvg + securityAvg + operationalAvg) / 3;

  const radarData = ALL_METRICS.map((m) => ({
    metric: m.name.replace(" (MTTR)", "").split(" ").slice(0, 2).join(" "),
    score: scores[m.id],
    fullMark: 5,
  }));

  const lowestTwo = useMemo(
    () => [...ALL_METRICS].sort((a, b) => scores[a.id] - scores[b.id]).slice(0, 2),
    [scores]
  );

  const sliderProps = { scores, setScores, tooltip, setTooltip };

  return (
    <div className="space-y-5">
      {/* Scoring panels */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[
          { key: "scalability", label: "Scalability Metrics", tag: "A" },
          { key: "security", label: "Security Posture", tag: "B" },
          { key: "operational", label: "Operational Excellence", tag: "C" },
        ].map(({ key, label, tag }) => (
          <div
            key={key}
            className="rounded-xl p-4 border bg-white/5"
            style={{ borderColor: SECTION_COLORS[key] + "30" }}
          >
            <h3
              className="font-semibold mb-4 flex items-center gap-2 text-sm"
              style={{ color: SECTION_COLORS[key] }}
            >
              <span
                className="px-1.5 py-0.5 rounded text-xs font-bold"
                style={{
                  backgroundColor: SECTION_COLORS[key] + "25",
                  color: SECTION_COLORS[key],
                }}
              >
                {tag}
              </span>
              {label}
            </h3>
            {METRICS[key].map((m) => (
              <MetricSlider key={m.id} metric={m} section={key} {...sliderProps} />
            ))}
          </div>
        ))}
      </div>

      {/* Results */}
      <Card>
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between mb-5 gap-3">
          <div>
            <h3 className="text-white text-lg font-bold">Architecture Maturity Assessment</h3>
            <p className="text-gray-500 text-xs">Weighted average across all 12 cloud-native metrics</p>
          </div>
          <MaturityBadge score={overallScore} />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Radar Chart */}
          <div>
            <p className="text-gray-400 text-xs text-center mb-2">12-Metric Radar Analysis</p>
            <ResponsiveContainer width="100%" height={280}>
              <RadarChart data={radarData} margin={{ top: 10, right: 30, bottom: 10, left: 30 }}>
                <PolarGrid stroke="#2d3748" />
                <PolarAngleAxis
                  dataKey="metric"
                  tick={{ fill: "#9ca3af", fontSize: 9 }}
                />
                <PolarRadiusAxis
                  domain={[0, 5]}
                  tick={{ fill: "#6b7280", fontSize: 8 }}
                  tickCount={4}
                />
                <Radar
                  name="Your Score"
                  dataKey="score"
                  stroke="#00bcd4"
                  fill="#00bcd4"
                  fillOpacity={0.25}
                  strokeWidth={2}
                />
                <Tooltip
                  contentStyle={TOOLTIP_STYLE}
                  labelStyle={{ color: "#e5e7eb" }}
                  itemStyle={{ color: "#00bcd4" }}
                />
              </RadarChart>
            </ResponsiveContainer>
          </div>

          {/* Gauge Charts */}
          <div className="flex flex-col justify-center">
            <p className="text-gray-400 text-xs text-center mb-4">Section Average Scores (/ 5.0)</p>
            <div className="flex justify-around mb-6">
              <ScoreGauge value={scalabilityAvg} label="Scalability" color="#00bcd4" />
              <ScoreGauge value={securityAvg} label="Security" color="#f59e0b" />
              <ScoreGauge value={operationalAvg} label="Operations" color="#8b5cf6" />
            </div>
            {/* Score table */}
            <div className="bg-gray-800/60 rounded-lg overflow-hidden">
              {[
                { label: "Scalability", val: scalabilityAvg, color: "#00bcd4" },
                { label: "Security Posture", val: securityAvg, color: "#f59e0b" },
                { label: "Operational Excellence", val: operationalAvg, color: "#8b5cf6" },
                { label: "Overall Maturity", val: overallScore, color: "#10b981" },
              ].map((row, i) => (
                <div
                  key={i}
                  className={`flex justify-between items-center px-4 py-2.5 ${
                    i < 3 ? "border-b border-gray-700/50" : "bg-gray-700/20"
                  }`}
                >
                  <span className="text-xs text-gray-300">{row.label}</span>
                  <div className="flex items-center gap-2">
                    <div className="w-24 bg-gray-700 rounded-full h-1.5">
                      <div
                        className="h-1.5 rounded-full"
                        style={{
                          width: `${(row.val / 5) * 100}%`,
                          backgroundColor: row.color,
                        }}
                      />
                    </div>
                    <span
                      className="text-sm font-bold tabular-nums w-8 text-right"
                      style={{ color: row.color }}
                    >
                      {row.val.toFixed(1)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </Card>

      {/* Recommendations */}
      <Card>
        <SectionTitle sub="Targeted guidance for the two lowest-scoring metrics">
          Improvement Recommendations
        </SectionTitle>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {lowestTwo.map((metric, i) => (
            <div
              key={metric.id}
              className="rounded-lg p-4 border border-red-500/20 bg-red-500/5"
            >
              <div className="flex items-center gap-2 mb-2.5 flex-wrap">
                <span className="bg-red-500/20 text-red-400 text-xs px-2 py-0.5 rounded-full font-semibold">
                  Priority {i + 1}
                </span>
                <span className="text-white font-medium text-sm">{metric.name}</span>
                <span className="text-red-400 text-xs ml-auto font-mono">
                  {scores[metric.id]}/5
                </span>
              </div>
              <p className="text-gray-300 text-xs leading-relaxed">{metric.recommendations}</p>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

// ─────────────────────────────────────────────────────────
// TAB 2 — ARCHITECTURE PATTERN SELECTOR
// ─────────────────────────────────────────────────────────

function Tab2PatternSelector() {
  const [selectedWorkloads, setSelectedWorkloads] = useState({});

  const toggle = (id) =>
    setSelectedWorkloads((p) => ({ ...p, [id]: !p[id] }));

  const recommendation = useMemo(() => {
    const sel = WORKLOADS.filter((w) => selectedWorkloads[w.id]);
    if (!sel.length) return null;
    const tk = sel.reduce((s, w) => s + w.k8s, 0);
    const ts = sel.reduce((s, w) => s + w.srv, 0);
    const total = tk + ts;
    const kp = Math.round((tk / total) * 100);
    const sp = 100 - kp;
    let rec, conf, color;
    if (kp >= 65) { rec = "Kubernetes"; conf = kp; color = "#00bcd4"; }
    else if (sp >= 65) { rec = "Serverless"; conf = sp; color = "#f59e0b"; }
    else { rec = "Hybrid"; conf = Math.min(Math.max(kp, sp) + 10, 92); color = "#8b5cf6"; }
    return { rec, conf, color, kp, sp };
  }, [selectedWorkloads]);

  const chartData = DEPLOYMENT_FEATURES.map((f) => ({
    feature: f.feature,
    "K8s Complexity": f.k8sComplexity,
    "Srv Complexity": f.srvComplexity,
    "K8s Cost Eff.": f.k8sCost,
    "Srv Cost Eff.": f.srvCost,
  }));

  return (
    <div className="space-y-5">
      {/* Comparison Matrix */}
      <Card className="overflow-x-auto">
        <SectionTitle sub="Based on Table 1 from Battula (2025) — Kubernetes vs. Serverless feature comparison">
          Deployment Architecture Comparison Matrix
        </SectionTitle>
        <table className="w-full text-xs min-w-[900px]">
          <thead>
            <tr className="border-b border-gray-700">
              {["Feature", "Kubernetes Approach", "Serverless Approach", "Primary Benefit", "K8s Complexity", "Srv Complexity", "K8s Cost Eff.", "Srv Cost Eff."].map((h, i) => (
                <th
                  key={i}
                  className="text-left py-2.5 pr-4 font-semibold"
                  style={{
                    color: i === 4 || i === 6 ? "#00bcd4" : i === 5 || i === 7 ? "#f59e0b" : "#9ca3af",
                  }}
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {DEPLOYMENT_FEATURES.map((f, i) => (
              <tr key={i} className="border-b border-gray-800 hover:bg-white/5 transition-colors">
                <td className="py-3 pr-4 font-semibold text-white whitespace-nowrap">{f.feature}</td>
                <td className="py-3 pr-4 text-gray-300 leading-relaxed">{f.kubernetes}</td>
                <td className="py-3 pr-4 text-gray-300 leading-relaxed">{f.serverless}</td>
                <td className="py-3 pr-4 text-gray-400 leading-relaxed">{f.benefit}</td>
                <td className="py-3 pr-4 w-28">
                  <MiniBar value={f.k8sComplexity} color="#00bcd4" />
                </td>
                <td className="py-3 pr-4 w-28">
                  <MiniBar value={f.srvComplexity} color="#f59e0b" />
                </td>
                <td className="py-3 pr-4 w-28">
                  <MiniBar value={f.k8sCost} color="#00bcd4" />
                </td>
                <td className="py-3 w-28">
                  <MiniBar value={f.srvCost} color="#f59e0b" />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Workload Selector */}
        <Card>
          <SectionTitle sub="Select your workloads — the tool recommends the best deployment pattern">
            Workload Selector
          </SectionTitle>
          <div className="space-y-2.5">
            {WORKLOADS.map((w) => (
              <label
                key={w.id}
                className="flex items-start gap-3 cursor-pointer group select-none"
                onClick={() => toggle(w.id)}
              >
                <div
                  className={`mt-0.5 w-4 h-4 rounded border-2 flex items-center justify-center flex-shrink-0 transition-colors ${
                    selectedWorkloads[w.id]
                      ? "bg-cyan-500 border-cyan-500"
                      : "border-gray-600 group-hover:border-gray-400"
                  }`}
                >
                  {selectedWorkloads[w.id] && (
                    <span className="text-white text-xs leading-none">✓</span>
                  )}
                </div>
                <div>
                  <div className="text-white text-sm font-medium">{w.label}</div>
                  <div className="text-gray-500 text-xs">{w.reason}</div>
                </div>
              </label>
            ))}
          </div>

          {recommendation && (
            <div
              className="mt-5 p-4 rounded-lg border-2 text-center"
              style={{
                borderColor: recommendation.color,
                backgroundColor: recommendation.color + "12",
              }}
            >
              <div className="text-xs text-gray-400 mb-1">Recommended Architecture</div>
              <div
                className="text-2xl font-bold tracking-wide"
                style={{ color: recommendation.color }}
              >
                {recommendation.rec}
              </div>
              <div className="text-sm text-gray-300 mt-1">
                {recommendation.conf}% confidence
              </div>
              <div className="flex justify-around mt-3 text-xs text-gray-500">
                <span>Kubernetes fit: {recommendation.kp}%</span>
                <span>Serverless fit: {recommendation.sp}%</span>
              </div>
            </div>
          )}
        </Card>

        {/* Bar Chart */}
        <Card>
          <SectionTitle sub="Grouped comparison of implementation complexity vs. cost efficiency per feature">
            Complexity vs. Cost Efficiency
          </SectionTitle>
          <ResponsiveContainer width="100%" height={320}>
            <BarChart
              data={chartData}
              margin={{ top: 5, right: 10, bottom: 20, left: -15 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#2d3748" />
              <XAxis
                dataKey="feature"
                tick={{ fill: "#9ca3af", fontSize: 9 }}
                angle={-30}
                textAnchor="end"
                interval={0}
              />
              <YAxis domain={[0, 5]} tick={{ fill: "#9ca3af", fontSize: 10 }} />
              <Tooltip
                contentStyle={TOOLTIP_STYLE}
                labelStyle={{ color: "#e5e7eb" }}
                itemStyle={{ color: "#9ca3af" }}
              />
              <Legend wrapperStyle={{ fontSize: "11px", paddingTop: "8px" }} />
              <Bar dataKey="K8s Complexity" fill="#00bcd4" opacity={0.85} radius={[2, 2, 0, 0]} />
              <Bar dataKey="Srv Complexity" fill="#f59e0b" opacity={0.85} radius={[2, 2, 0, 0]} />
              <Bar dataKey="K8s Cost Eff." fill="#3b82f6" opacity={0.85} radius={[2, 2, 0, 0]} />
              <Bar dataKey="Srv Cost Eff." fill="#10b981" opacity={0.85} radius={[2, 2, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Card>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────
// TAB 3 — SECURITY FRAMEWORK VISUALIZER
// ─────────────────────────────────────────────────────────

function Tab3SecurityVisualizer() {
  const [activeLayer, setActiveLayer] = useState(null);

  const active = SECURITY_LAYERS.find((l) => l.id === activeLayer);

  return (
    <div className="space-y-5">
      <Card>
        <SectionTitle sub="Click a layer to explore the paper's four-layer security architecture">
          Security Architecture Layers — Interactive Diagram
        </SectionTitle>
        <div className="flex flex-col md:flex-row gap-6">
          {/* Concentric Layer Diagram */}
          <div className="flex-shrink-0 flex items-center justify-center md:w-72">
            <div className="relative" style={{ width: 268, height: 268 }}>
              {SECURITY_LAYERS.map((layer, i) => {
                const size = 268 - i * 56;
                const offset = i * 28;
                const isActive = activeLayer === layer.id;
                return (
                  <div
                    key={layer.id}
                    className="absolute flex items-end justify-center cursor-pointer rounded-2xl transition-all duration-200"
                    style={{
                      width: size,
                      height: size,
                      top: offset,
                      left: offset,
                      backgroundColor: isActive
                        ? layer.color + "20"
                        : "rgba(255,255,255,0.02)",
                      border: `2px solid ${isActive ? layer.color : layer.color + "35"}`,
                      zIndex: SECURITY_LAYERS.length - i,
                    }}
                    onClick={() =>
                      setActiveLayer(activeLayer === layer.id ? null : layer.id)
                    }
                    title={layer.name}
                  >
                    <span
                      className="text-xs font-semibold text-center pb-2 px-2 leading-tight"
                      style={{ color: isActive ? layer.color : layer.color + "80" }}
                    >
                      {layer.name}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Detail Panel */}
          <div className="flex-1 min-h-64">
            {active ? (
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <div
                    className="w-3 h-3 rounded-full flex-shrink-0"
                    style={{ backgroundColor: active.color }}
                  />
                  <h4 className="text-white font-bold text-base">{active.name}</h4>
                </div>

                <div>
                  <div className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1">
                    What It Is
                  </div>
                  <p className="text-gray-300 text-sm leading-relaxed">{active.what}</p>
                </div>

                <div>
                  <div className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1">
                    Why It Matters in FinTech
                  </div>
                  <p className="text-gray-300 text-sm leading-relaxed">{active.why}</p>
                </div>

                <div>
                  <div className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">
                    Key Technologies
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {active.technologies.map((t, i) => (
                      <span
                        key={i}
                        className="text-xs px-2 py-1 rounded-md font-medium"
                        style={{
                          backgroundColor: active.color + "18",
                          color: active.color,
                        }}
                      >
                        {t}
                      </span>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">
                    Compliance Relevance
                  </div>
                  <div className="flex gap-2 flex-wrap">
                    {active.compliance.map((c, i) => (
                      <span
                        key={i}
                        className="text-xs px-2 py-1 bg-gray-700/80 text-gray-300 rounded font-mono"
                      >
                        {c}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-center h-full text-gray-600 text-sm">
                <div className="text-center">
                  <div className="text-5xl mb-3">🔒</div>
                  <div className="text-gray-400">Click any layer to explore</div>
                  <div className="text-xs mt-1 text-gray-600">
                    Outermost: API Gateway → Innermost: Secrets Mgmt
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </Card>

      {/* Fig 1 Bar Chart */}
      <Card>
        <SectionTitle sub="Reproduced from Fig. 1 — relative component scores across four evaluation dimensions">
          Architectural Components Analysis
        </SectionTitle>
        <ResponsiveContainer width="100%" height={310}>
          <BarChart
            data={FIG1_DATA}
            margin={{ top: 5, right: 30, bottom: 5, left: -10 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#2d3748" />
            <XAxis
              dataKey="component"
              tick={{ fill: "#9ca3af", fontSize: 10 }}
            />
            <YAxis domain={[0, 5]} tick={{ fill: "#9ca3af", fontSize: 10 }} />
            <Tooltip
              contentStyle={TOOLTIP_STYLE}
              labelStyle={{ color: "#e5e7eb" }}
              itemStyle={{ color: "#9ca3af" }}
            />
            <Legend wrapperStyle={{ fontSize: "11px" }} />
            <Bar dataKey="category" name="Category Importance" fill="#00bcd4" opacity={0.85} radius={[2, 2, 0, 0]} />
            <Bar dataKey="complexity" name="Implementation Complexity" fill="#f59e0b" opacity={0.85} radius={[2, 2, 0, 0]} />
            <Bar dataKey="impact" name="Business Impact" fill="#8b5cf6" opacity={0.85} radius={[2, 2, 0, 0]} />
            <Bar dataKey="security" name="Security Relevance" fill="#10b981" opacity={0.85} radius={[2, 2, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </Card>
    </div>
  );
}

// ─────────────────────────────────────────────────────────
// TAB 4 — CLOUD CHALLENGES DASHBOARD
// ─────────────────────────────────────────────────────────

function Tab4CloudChallenges() {
  const [geoRegions, setGeoRegions] = useState(1);
  const [activeRegion, setActiveRegion] = useState("US");
  const [regionChecks, setRegionChecks] = useState({});
  const [iso, setIso] = useState({
    network: false,
    compute: false,
    data: false,
    quotas: false,
    monitoring: false,
  });

  const toggleIso = (k) => setIso((p) => ({ ...p, [k]: !p[k] }));
  const secScore = Object.values(iso).filter(Boolean).length * 20;

  const BASE_LATENCY = 250;
  const latency = Math.round(BASE_LATENCY * (1 - (geoRegions - 1) * 0.15));
  const latencyReduction = Math.round(((BASE_LATENCY - latency) / BASE_LATENCY) * 100);

  const GEO_NAMES = ["US-East", "US-West", "EU-West", "AP-Southeast", "AP-Northeast"];

  const toggleCheck = (rk, idx) => {
    const k = `${rk}-${idx}`;
    setRegionChecks((p) => ({ ...p, [k]: !p[k] }));
  };

  const completionPct = (rk) => {
    const total = REGIONS[rk].checklist.length;
    const done = REGIONS[rk].checklist.filter((_, i) => regionChecks[`${rk}-${i}`]).length;
    return Math.round((done / total) * 100);
  };

  const ISO_CONTROLS = [
    { key: "network", label: "Network-level isolation", icon: "🌐" },
    { key: "compute", label: "Compute-level isolation", icon: "⚙️" },
    { key: "data", label: "Data-level isolation (RLS)", icon: "🗄️" },
    { key: "quotas", label: "Resource quotas per tenant", icon: "📊" },
    { key: "monitoring", label: "Tenant-aware monitoring", icon: "👁️" },
  ];

  const FLOW_NODES = [
    { label: "User", icon: "👤", color: "#00bcd4" },
    { label: "CDN", icon: "🌐", color: "#00bcd4" },
    { label: "Edge Node", icon: "⚡", color: "#f59e0b" },
    { label: "Load Balancer", icon: "⚖️", color: "#f59e0b" },
    { label: "Microservice", icon: "🔧", color: "#8b5cf6" },
    { label: "Connection Pool", icon: "🔗", color: "#8b5cf6" },
    { label: "Database", icon: "🗄️", color: "#10b981" },
  ];

  const hopLatency = Math.round(latency / 6);

  return (
    <div className="space-y-5">
      {/* Panel 1: Latency */}
      <Card>
        <SectionTitle sub="Visualise the latency impact of geographic distribution across cloud regions">
          Panel 1: Latency Management
        </SectionTitle>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Flow Diagram */}
          <div className="flex flex-col items-center">
            {FLOW_NODES.map((node, i) => (
              <div key={i} className="flex flex-col items-center w-full max-w-xs">
                <div
                  className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium w-48 justify-center border transition-colors"
                  style={{
                    borderColor: node.color + "50",
                    backgroundColor: node.color + "12",
                    color: node.color,
                  }}
                >
                  <span>{node.icon}</span>
                  <span>{node.label}</span>
                </div>
                {i < FLOW_NODES.length - 1 && (
                  <div className="text-gray-600 text-xs my-1 flex items-center gap-1">
                    <span>↓</span>
                    <span className="font-mono text-gray-500">~{hopLatency}ms</span>
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Slider + Stats */}
          <div className="flex flex-col justify-center gap-4">
            <div>
              <label className="text-gray-300 text-sm font-medium">
                Geographic Distribution
              </label>
              <div className="flex justify-between text-xs text-gray-500 mt-1 mb-2">
                <span>1 Region</span>
                <span>5 Regions</span>
              </div>
              <input
                type="range"
                min="1"
                max="5"
                step="1"
                value={geoRegions}
                onChange={(e) => setGeoRegions(parseInt(e.target.value))}
                className="w-full h-2 rounded-lg appearance-none cursor-pointer"
                style={{ accentColor: "#00bcd4" }}
              />
              <div className="flex justify-between text-xs text-gray-700 mt-0.5">
                {[1, 2, 3, 4, 5].map((n) => <span key={n}>{n}</span>)}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {[
                { label: "P95 Latency", value: `${latency}ms`, sub: `Base: ${BASE_LATENCY}ms`, color: "#00bcd4" },
                { label: "Latency Reduction", value: `${latencyReduction}%`, sub: "vs. single region", color: "#10b981" },
              ].map((s, i) => (
                <div key={i} className="bg-gray-800/80 rounded-lg p-3 border border-gray-700">
                  <div className="text-xs text-gray-400">{s.label}</div>
                  <div className="text-xl font-bold font-mono mt-0.5" style={{ color: s.color }}>
                    {s.value}
                  </div>
                  <div className="text-xs text-gray-600">{s.sub}</div>
                </div>
              ))}
            </div>

            <div className="bg-gray-800/80 rounded-lg p-3 border border-gray-700">
              <div className="text-xs text-gray-400 mb-2">Active Regions</div>
              <div className="flex gap-1.5 flex-wrap">
                {GEO_NAMES.slice(0, geoRegions).map((r, i) => (
                  <span key={i} className="text-xs px-2 py-0.5 bg-cyan-500/15 text-cyan-400 rounded font-mono">
                    {r}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      </Card>

      {/* Panel 2: Multi-Tenancy */}
      <Card>
        <SectionTitle sub="Toggle isolation controls to see how they strengthen tenant security boundaries">
          Panel 2: Multi-Tenancy Isolation
        </SectionTitle>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Visual */}
          <div>
            {/* Tenant Silos */}
            <div className="flex justify-around mb-4">
              {["Tenant A", "Tenant B", "Tenant C"].map((t, i) => (
                <div key={i} className="flex flex-col items-center">
                  <div className="bg-blue-500/10 border-2 border-blue-500/40 rounded-xl p-3 w-22 text-center">
                    <div className="text-blue-300 text-xs font-bold mb-2">{t}</div>
                    {["App Layer", "Data Layer", "Config"].map((l, j) => (
                      <div
                        key={j}
                        className="text-xs px-1.5 py-0.5 rounded mb-1 transition-colors text-center"
                        style={{
                          backgroundColor:
                            (j === 0 && iso.compute) ||
                            (j === 1 && iso.data)
                              ? "#10b98125"
                              : "#374151",
                          color:
                            (j === 0 && iso.compute) ||
                            (j === 1 && iso.data)
                              ? "#10b981"
                              : "#9ca3af",
                        }}
                      >
                        {l}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            {/* Shared Infra */}
            <div
              className="border-2 rounded-lg p-3 text-center transition-all duration-300"
              style={{
                borderColor: iso.network ? "#10b98160" : "#374151",
                backgroundColor: iso.network ? "#10b98108" : "#111827",
              }}
            >
              <div className="text-xs text-gray-500 mb-2">Shared Infrastructure</div>
              <div className="flex justify-around flex-wrap gap-2">
                {[
                  { label: "K8s Cluster", active: false },
                  { label: "Network", active: iso.network },
                  { label: "Storage", active: iso.data },
                  { label: "Monitoring", active: iso.monitoring },
                ].map((s, i) => (
                  <span
                    key={i}
                    className="text-xs px-2 py-1 rounded transition-colors"
                    style={{
                      backgroundColor: s.active ? "#10b98120" : "#374151",
                      color: s.active ? "#10b981" : "#9ca3af",
                    }}
                  >
                    {s.label}
                  </span>
                ))}
              </div>
            </div>

            {/* Security Score Meter */}
            <div className="mt-4 bg-gray-800/80 rounded-lg p-3 border border-gray-700">
              <div className="flex justify-between mb-1.5">
                <span className="text-xs text-gray-400">Isolation Security Score</span>
                <span
                  className="text-sm font-bold font-mono"
                  style={{
                    color: secScore >= 80 ? "#10b981" : secScore >= 60 ? "#f59e0b" : "#ef4444",
                  }}
                >
                  {secScore}%
                </span>
              </div>
              <div className="h-2.5 bg-gray-700 rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{
                    width: `${secScore}%`,
                    backgroundColor:
                      secScore >= 80 ? "#10b981" : secScore >= 60 ? "#f59e0b" : "#ef4444",
                  }}
                />
              </div>
              <div className="flex justify-between text-xs text-gray-600 mt-1">
                <span>Vulnerable</span>
                <span>Isolated</span>
              </div>
            </div>
          </div>

          {/* Toggles */}
          <div className="space-y-3">
            {ISO_CONTROLS.map((ctrl) => (
              <div
                key={ctrl.key}
                className="flex items-center justify-between bg-gray-800/80 rounded-lg px-4 py-3 border border-gray-700"
              >
                <div className="flex items-center gap-2.5">
                  <span className="text-base">{ctrl.icon}</span>
                  <span className="text-sm text-gray-300">{ctrl.label}</span>
                </div>
                <div className="flex items-center gap-3">
                  <span
                    className="text-xs font-semibold"
                    style={{ color: iso[ctrl.key] ? "#10b981" : "#ef4444" }}
                  >
                    {iso[ctrl.key] ? "ACTIVE" : "OFF"}
                  </span>
                  <button
                    onClick={() => toggleIso(ctrl.key)}
                    className="relative inline-flex h-5 w-10 items-center rounded-full transition-colors focus:outline-none"
                    style={{ backgroundColor: iso[ctrl.key] ? "#10b981" : "#4b5563" }}
                    aria-checked={iso[ctrl.key]}
                    role="switch"
                  >
                    <span
                      className="inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform"
                      style={{ transform: iso[ctrl.key] ? "translateX(22px)" : "translateX(4px)" }}
                    />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </Card>

      {/* Panel 3: Data Sovereignty */}
      <Card>
        <SectionTitle sub="Click a region to view its regulatory requirements and track compliance progress">
          Panel 3: Data Sovereignty & Compliance
        </SectionTitle>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* SVG Map */}
          <div>
            <div className="bg-gray-800/60 rounded-xl p-4 border border-gray-700">
              <svg viewBox="0 0 420 220" className="w-full">
                <rect width="420" height="220" fill="#0d1b2a" rx="10" />

                {/* Decorative grid lines */}
                {[40, 80, 120, 160, 200].map((y) => (
                  <line key={y} x1="0" y1={y} x2="420" y2={y} stroke="#1a2540" strokeWidth="1" />
                ))}
                {[70, 140, 210, 280, 350].map((x) => (
                  <line key={x} x1={x} y1="0" x2={x} y2="220" stroke="#1a2540" strokeWidth="1" />
                ))}

                {/* US */}
                <g className="cursor-pointer" onClick={() => setActiveRegion("US")}>
                  <rect
                    x="20" y="50" width="125" height="90" rx="8"
                    fill={activeRegion === "US" ? REGIONS.US.color + "30" : "#1a2540"}
                    stroke={activeRegion === "US" ? REGIONS.US.color : "#374151"}
                    strokeWidth="2"
                  />
                  <text x="82" y="82" textAnchor="middle" fill={activeRegion === "US" ? REGIONS.US.color : "#6b7280"} fontSize="14" fontWeight="bold">🇺🇸 US</text>
                  <text x="82" y="102" textAnchor="middle" fill="#6b7280" fontSize="9">PCI DSS · SOC2 · CCPA</text>
                  <text x="82" y="118" textAnchor="middle" fill={activeRegion === "US" ? REGIONS.US.color + "90" : "#4b5563"} fontSize="8">
                    {completionPct("US")}% compliant
                  </text>
                  <rect x="30" y="125" width={Math.round((completionPct("US") / 100) * 105)} height="3" rx="2" fill={REGIONS.US.color} />
                  <rect x="30" y="125" width="105" height="3" rx="2" fill="#2d3748" />
                  <rect x="30" y="125" width={Math.round((completionPct("US") / 100) * 105)} height="3" rx="2" fill={REGIONS.US.color} />
                </g>

                {/* EU */}
                <g className="cursor-pointer" onClick={() => setActiveRegion("EU")}>
                  <rect
                    x="165" y="30" width="110" height="90" rx="8"
                    fill={activeRegion === "EU" ? REGIONS.EU.color + "30" : "#1a2540"}
                    stroke={activeRegion === "EU" ? REGIONS.EU.color : "#374151"}
                    strokeWidth="2"
                  />
                  <text x="220" y="62" textAnchor="middle" fill={activeRegion === "EU" ? REGIONS.EU.color : "#6b7280"} fontSize="14" fontWeight="bold">🇪🇺 EU</text>
                  <text x="220" y="82" textAnchor="middle" fill="#6b7280" fontSize="9">GDPR · PSD2</text>
                  <text x="220" y="97" textAnchor="middle" fill="#6b7280" fontSize="9">EBA Guidelines</text>
                  <text x="220" y="112" textAnchor="middle" fill={activeRegion === "EU" ? REGIONS.EU.color + "90" : "#4b5563"} fontSize="8">
                    {completionPct("EU")}% compliant
                  </text>
                  <rect x="175" y="112" width="90" height="3" rx="2" fill="#2d3748" />
                  <rect x="175" y="112" width={Math.round((completionPct("EU") / 100) * 90)} height="3" rx="2" fill={REGIONS.EU.color} />
                </g>

                {/* APAC */}
                <g className="cursor-pointer" onClick={() => setActiveRegion("APAC")}>
                  <rect
                    x="295" y="45" width="110" height="95" rx="8"
                    fill={activeRegion === "APAC" ? REGIONS.APAC.color + "30" : "#1a2540"}
                    stroke={activeRegion === "APAC" ? REGIONS.APAC.color : "#374151"}
                    strokeWidth="2"
                  />
                  <text x="350" y="78" textAnchor="middle" fill={activeRegion === "APAC" ? REGIONS.APAC.color : "#6b7280"} fontSize="13" fontWeight="bold">🌏 APAC</text>
                  <text x="350" y="96" textAnchor="middle" fill="#6b7280" fontSize="9">MAS · PDPA</text>
                  <text x="350" y="110" textAnchor="middle" fill="#6b7280" fontSize="9">APRA CPS 234</text>
                  <text x="350" y="126" textAnchor="middle" fill={activeRegion === "APAC" ? REGIONS.APAC.color + "90" : "#4b5563"} fontSize="8">
                    {completionPct("APAC")}% compliant
                  </text>
                  <rect x="305" y="126" width="90" height="3" rx="2" fill="#2d3748" />
                  <rect x="305" y="126" width={Math.round((completionPct("APAC") / 100) * 90)} height="3" rx="2" fill={REGIONS.APAC.color} />
                </g>

                <text x="210" y="198" textAnchor="middle" fill="#4b5563" fontSize="9">
                  Click a region to view compliance checklist
                </text>
              </svg>
            </div>
          </div>

          {/* Compliance Checklist */}
          <div>
            {activeRegion && (
              <div>
                <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
                  <h4 className="text-white font-semibold">
                    {REGIONS[activeRegion].name}
                  </h4>
                  <div className="flex gap-1.5 flex-wrap">
                    {REGIONS[activeRegion].regulations.map((r, i) => (
                      <span
                        key={i}
                        className="text-xs px-2 py-0.5 rounded font-semibold"
                        style={{
                          backgroundColor: REGIONS[activeRegion].color + "20",
                          color: REGIONS[activeRegion].color,
                        }}
                      >
                        {r}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="mb-3 bg-gray-800/80 rounded-lg p-2.5 border border-gray-700">
                  <div className="flex justify-between text-xs mb-1.5">
                    <span className="text-gray-400">Compliance Completion</span>
                    <span
                      className="font-bold font-mono"
                      style={{ color: REGIONS[activeRegion].color }}
                    >
                      {completionPct(activeRegion)}%
                    </span>
                  </div>
                  <div className="h-2 bg-gray-700 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${completionPct(activeRegion)}%`,
                        backgroundColor: REGIONS[activeRegion].color,
                      }}
                    />
                  </div>
                </div>

                <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                  {REGIONS[activeRegion].checklist.map((item, idx) => {
                    const checked = regionChecks[`${activeRegion}-${idx}`];
                    return (
                      <label
                        key={idx}
                        className="flex items-start gap-2 cursor-pointer group select-none"
                        onClick={() => toggleCheck(activeRegion, idx)}
                      >
                        <div
                          className="mt-0.5 w-4 h-4 rounded border flex items-center justify-center flex-shrink-0 transition-colors"
                          style={
                            checked
                              ? { backgroundColor: REGIONS[activeRegion].color, borderColor: REGIONS[activeRegion].color }
                              : { borderColor: "#4b5563" }
                          }
                        >
                          {checked && <span className="text-white text-xs leading-none">✓</span>}
                        </div>
                        <span
                          className={`text-xs leading-relaxed transition-colors ${
                            checked ? "line-through text-gray-600" : "text-gray-300 group-hover:text-white"
                          }`}
                        >
                          {item}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      </Card>
    </div>
  );
}

// ─────────────────────────────────────────────────────────
// ROOT APP
// ─────────────────────────────────────────────────────────

const TABS = [
  { id: 0, label: "Architecture Evaluator", icon: "📊" },
  { id: 1, label: "Pattern Selector", icon: "⚖️" },
  { id: 2, label: "Security Framework", icon: "🔒" },
  { id: 3, label: "Cloud Challenges", icon: "☁️" },
];

export default function App() {
  const [activeTab, setActiveTab] = useState(0);

  return (
    <div className="min-h-screen" style={{ backgroundColor: "#0f1729" }}>
      {/* ── Navbar ── */}
      <nav
        className="sticky top-0 z-50 px-4 py-3"
        style={{
          backgroundColor: "#0a1020",
          borderBottom: "1px solid #1e2d47",
        }}
      >
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          {/* Brand */}
          <div>
            <div className="flex items-center gap-2">
              <span className="text-2xl">💹</span>
              <h1 className="text-base font-bold text-white tracking-tight">
                FinTech Architecture Evaluator
              </h1>
            </div>
            <p className="text-xs text-gray-600 mt-0.5 ml-8">
              Battula, S.T. (2025) ·{" "}
              <em>IJSRCSEIT</em> 11(2), 1940–1950
            </p>
          </div>

          {/* Tab navigation */}
          <div className="flex gap-1.5 flex-wrap">
            {TABS.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className="px-3 py-1.5 rounded-lg text-xs font-medium transition-all duration-150 whitespace-nowrap"
                style={{
                  backgroundColor:
                    activeTab === tab.id ? "#00bcd4" : "transparent",
                  color:
                    activeTab === tab.id ? "#0f1729" : "#9ca3af",
                  border:
                    activeTab === tab.id
                      ? "1px solid #00bcd4"
                      : "1px solid #1e2d47",
                }}
              >
                {tab.icon} {tab.label}
              </button>
            ))}
          </div>
        </div>
      </nav>

      {/* ── Main Content ── */}
      <main className="max-w-7xl mx-auto px-4 py-6">
        {activeTab === 0 && <Tab1ArchitectureEvaluator />}
        {activeTab === 1 && <Tab2PatternSelector />}
        {activeTab === 2 && <Tab3SecurityVisualizer />}
        {activeTab === 3 && <Tab4CloudChallenges />}
      </main>

      {/* ── Footer ── */}
      <footer
        className="mt-10 px-4 py-5"
        style={{ borderTop: "1px solid #1e2d47" }}
      >
        <div className="max-w-7xl mx-auto text-center">
          <p className="text-xs text-gray-700 leading-relaxed">
            Based on: Battula, S.T. (2025). A Comprehensive Framework for
            Evaluating the Scalability and Security of Fintech Web Applications
            in a Cloud-Native Environment.{" "}
            <em>International Journal of Scientific Research in Computer Science,
            Engineering and Information Technology (IJSRCSEIT)</em>, 11(2),
            1940–1950.
          </p>
          <p className="text-xs text-gray-800 mt-1">
            Built with React · Tailwind CSS · Recharts
          </p>
        </div>
      </footer>
    </div>
  );
}
