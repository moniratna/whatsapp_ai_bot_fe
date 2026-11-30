"use client";

import { useEffect, useState } from "react";
import "./field-history.css";
import {
  Activity,
  ArrowDownToLine,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Bell,
  Check,
  ChevronDown,
  CircleHelp,
  Clock3,
  FileBarChart,
  Filter,
  Home,
  Inbox,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageCircle,
  MoreHorizontal,
  Search,
  Send,
  Settings,
  Sparkles,
  TrendingUp,
  UserRound,
  Users,
  X,
} from "lucide-react";
import { dashboardApi } from "@/lib/api";
import type { ReviewTask } from "@/lib/api";
import type {
  Customer,
  CustomerPage,
  DashboardReport,
  DashboardSummary,
} from "@/lib/data";

type Page =
  | "overview"
  | "customers"
  | "reports"
  | "conversations"
  | "review_inbox"
  | "integrations";

const historyLabels: Record<string, string> = {
  budget_min: "Minimum budget", budget_max: "Maximum budget", currency: "Currency",
  locations: "Preferred locations", property_type: "Property type", transaction_type: "Transaction",
  bedrooms_min: "Minimum bedrooms", bedrooms_max: "Maximum bedrooms", timing_text: "Timeline",
  purpose: "Purpose", preferences: "Preferences", notes: "Notes", size_min: "Minimum size",
  size_max: "Maximum size", size_unit: "Size unit", ownership_status: "Ownership status",
};

function historyValue(value: unknown): string {
  if (value == null || value === "") return "Not recorded";
  if (Array.isArray(value)) return value.map(historyValue).join(", ") || "None";
  if (typeof value === "object") {
    const obj = value as Record<string, unknown>;
    const label = obj.label ?? obj.name ?? obj.location;
    if (typeof label === "string" && label.trim()) return label;
    return Object.entries(obj)
      .filter(([key, item]) => key !== "source_text" && item != null && item !== "")
      .map(([key, item]) => `${historyLabels[key] ?? key.replaceAll("_", " ")}: ${historyValue(item)}`)
      .join(" · ") || "Not recorded";
  }
  if (typeof value === "boolean") return value ? "Yes" : "No";
  return String(value);
}

function historyDate(value: string | null): string {
  if (!value) return "Date unavailable";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Date unavailable" : date.toLocaleString([], {
    day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit",
  });
}
const pageLabels: Record<Page, string> = {
  overview: "Overview",
  customers: "Customers",
  reports: "Reports",
  conversations: "Conversations",
  review_inbox: "Review inbox",
  integrations: "Integrations",
};

function relativeTime(value: string | null | undefined) {
  if (!value) return "No recent activity";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  const minutes = Math.max(
    0,
    Math.floor((Date.now() - date.getTime()) / 60000),
  );
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hr${hours === 1 ? "" : "s"} ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days} days ago`;
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}
function shortDate(value: string | null | undefined) {
  if (!value) return "Unknown";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
        year: "numeric",
      });
}
function Avatar({
  customer,
  small = false,
}: {
  customer: Customer;
  small?: boolean;
}) {
  return (
    <span className={`avatar ${customer.color} ${small ? "avatar-small" : ""}`}>
      {customer.initials}
    </span>
  );
}
function customerDisplayName(customer: Customer) {
  const name = customer.name?.trim() ?? "";
  if (name && name.toLowerCase().replace(/\s+/g, " ") !== "whatsapp contact") return name;
  return customer.phone || name || "WhatsApp contact";
}
function Pill({
  children,
  tone = "",
}: {
  children: React.ReactNode;
  tone?: string;
}) {
  return <span className={`pill ${tone}`}>{children}</span>;
}
function Button({
  children,
  primary = false,
  onClick,
}: {
  children: React.ReactNode;
  primary?: boolean;
  onClick?: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={`button ${primary ? "button-primary" : ""}`}
    >
      {children}
    </button>
  );
}

function Metric({
  label,
  value,
  change,
  icon: Icon,
  tone = "teal",
}: {
  label: string;
  value: string;
  change: string;
  icon: typeof Users;
  tone?: string;
}) {
  return (
    <article className="metric-card">
      <div className="metric-top">
        <span>{label}</span>
        <span className={`metric-icon ${tone}`}>
          <Icon size={16} />
        </span>
      </div>
      <strong className="metric-value">{value}</strong>
      <div className="metric-foot">
        <span className="trend-up">
          <ArrowUpRight size={12} />
          {change}
        </span>
        <span>vs. last month</span>
      </div>
      <svg className="metric-spark" viewBox="0 0 62 24" aria-hidden="true">
        <path
          d="M1 20 C8 16 10 19 17 13 S27 15 33 9 S43 12 49 6 S56 6 61 2"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
    </article>
  );
}
function GrowthChart({
  points,
}: {
  points: { label: string; count: number }[];
}) {
  if (!points.length)
    return (
      <div className="chart-empty">
        Customer growth data will appear as customers are added.
      </div>
    );
  const max = Math.max(1, ...points.map((point) => point.count));
  const coords = points.map((point, index) => ({
    x: 40 + index * (600 / Math.max(points.length - 1, 1)),
    y: 150 - (point.count / max) * 125,
  }));
  const line = coords
    .map((p, index) => `${index ? "L" : "M"}${p.x},${p.y}`)
    .join(" ");
  const area = `${line} L640,160 L40,160 Z`;
  const labelIndexes = [
    ...new Set([
      0,
      Math.floor((points.length - 1) / 4),
      Math.floor((points.length - 1) / 2),
      Math.floor(((points.length - 1) * 3) / 4),
      points.length - 1,
    ]),
  ];
  return (
    <div className="chart-area">
      <svg
        viewBox="0 0 650 190"
        preserveAspectRatio="none"
        role="img"
        aria-label="Customer growth over selected period"
      >
        <defs>
          <linearGradient id="growth-fill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="#208476" stopOpacity=".16" />
            <stop offset="1" stopColor="#208476" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[20, 60, 100, 140].map((y) => (
          <line key={y} className="chart-grid" x1="40" y1={y} x2="640" y2={y} />
        ))}
        <path d={area} fill="url(#growth-fill)" />
        <path className="chart-line" d={line} />
        {coords.length > 1 && (
          <circle
            cx={coords.at(-1)?.x}
            cy={coords.at(-1)?.y}
            r="4"
            fill="white"
            stroke="#187d72"
            strokeWidth="2"
          />
        )}
        {labelIndexes.map((i) => (
          <text
            key={i}
            className="chart-label"
            x={coords[i].x}
            y="182"
            textAnchor={
              i === 0 ? "start" : i === points.length - 1 ? "end" : "middle"
            }
          >
            {points[i].label}
          </text>
        ))}
      </svg>
    </div>
  );
}
function Table({
  rows,
  onSelect,
}: {
  rows: Customer[];
  onSelect: (customer: Customer) => void;
}) {
  return (
    <div className="table-scroll">
      <table className="customer-table">
        <thead>
          <tr>
            <th>CUSTOMER</th>
            <th>INTENT</th>
            <th>LOCATION</th>
            <th>BUDGET</th>
            <th>SENTIMENT</th>
            <th>LAST ACTIVE</th>
            {/* <th>CRM</th> */}
          </tr>
        </thead>
        <tbody>
          {rows.length ? (
            rows.map((c) => (
              <tr
                key={c.id}
                onClick={() => onSelect(c)}
                tabIndex={0}
                onKeyDown={(e) => e.key === "Enter" && onSelect(c)}
              >
                <td>
                  <div className="customer-cell">
                    <Avatar customer={c} small />
                    <div>
                      <div className="customer-name">{customerDisplayName(c)}</div>
                      {customerDisplayName(c) !== c.phone && (
                        <div className="customer-sub">{c.phone}</div>
                      )}
                    </div>
                  </div>
                </td>
                <td>
                  <Pill
                    tone={
                      c.intent === "Buy property"
                        ? "investment"
                        : c.intent === "Rent property"
                          ? "rent"
                          : ""
                    }
                  >
                    {c.intent}
                  </Pill>
                </td>
                <td>{c.location}</td>
                <td className="budget">{c.budget}</td>
                <td>
                  <span className="mini-face">
                    <i className={`face-dot ${c.sentiment.toLowerCase()}`} />
                    {c.sentiment}
                  </span>
                </td>
                <td>{relativeTime(c.lastActive)}</td>
                {/* <td>
                  <Pill tone={`crm-${c.crm.toLowerCase()}`}>
                    ● &nbsp;{c.crm}
                  </Pill>
                </td> */}
              </tr>
            ))
          ) : (
            <tr>
              <td colSpan={6} className="no-results">
                No customers match those filters.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
function Heading({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow: string;
  title: string;
  description: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="page-heading">
      <div>
        <div className="eyebrow">{eyebrow}</div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      <div className="heading-actions">
        <button className="button">
          {" "}
          <Clock3 size={14} /> Last 30 days <ChevronDown size={13} />
        </button>
        {actions}
      </div>
    </div>
  );
}
function Overview({
  onSelect,
  setPage,
  summary,
  reports,
  recent,
}: {
  onSelect: (c: Customer) => void;
  setPage: (p: Page) => void;
  summary: DashboardSummary | null;
  reports: DashboardReport | null;
  recent: Customer[];
}) {
  const intents = reports?.intentDistribution ?? [];
  return (
    <>
      <Heading
        eyebrow="CUSTOMER OVERVIEW"
        title="Customer Overview"
        description="A live view of your WhatsApp customers and property leads."
        actions={
          <Button primary onClick={() => setPage("reports")}>
            <ArrowRight size={15} /> View reports
          </Button>
        }
      />
      <section className="metrics-grid">
        <Metric
          label="Total customers"
          value={summary?.totalCustomers.toLocaleString() ?? "—"}
          change={
            summary?.customerGrowthPct == null
              ? "—"
              : `${summary.customerGrowthPct}%`
          }
          icon={Users}
        />
        <Metric
          label="Qualified leads"
          value={summary?.qualifiedLeads.toLocaleString() ?? "—"}
          change={
            summary?.qualifiedGrowthPct == null
              ? "—"
              : `${summary.qualifiedGrowthPct}%`
          }
          icon={Sparkles}
          tone="purple"
        />
        <Metric
          label="Positive sentiment"
          value={summary?.positiveSentimentPct == null ? "—" : `${summary.positiveSentimentPct}%`}
          change="Not available in backend data"
          icon={MessageCircle}
          tone="amber"
        />
        {/* <Metric
          label="CRM synced"
          value={summary ? `${summary.crmSyncPct}%` : "—"}
          change={`${summary?.crmSynced ?? 0} synced`}
          icon={Check}
          tone="blue"
        /> */}
      </section>
      <section className="dashboard-grid">
        <article className="panel">
          <div className="panel-head">
            <div>
              <div className="panel-title">Customer growth</div>
              <div className="panel-subtitle">
                New customers added in the last 30 days
              </div>
            </div>
            <div className="legend">
              <span>
                <i />
                New customers
              </span>
            </div>
          </div>
          <GrowthChart points={reports?.customerGrowth ?? []} />
        </article>
        <article className="panel">
          <div className="panel-head">
            <div>
              <div className="panel-title">Lead intent</div>
              <div className="panel-subtitle">
                What customers are looking for
              </div>
            </div>
            <button className="text-link" onClick={() => setPage("reports")}>
              Details <ArrowRight size={12} />
            </button>
          </div>
          <div className="intent-list">
            {intents.length ? (
              intents.slice(0, 4).map((item) => (
                <div className="intent-row" key={item.label}>
                  <span>{item.label}</span>
                  <div className="intent-track">
                    <div
                      className={`intent-fill ${item.label === "Investment" ? "invest" : item.label === "Rent property" ? "rent" : "other"}`}
                      style={{ width: `${item.percentage}%` }}
                    />
                  </div>
                  <strong>{item.percentage}%</strong>
                </div>
              ))
            ) : (
              <p className="empty-copy">
                Lead intent will appear after the bot captures customer
                requirements.
              </p>
            )}
          </div>
          <div className="intent-foot">
            <span>Growth purpose</span>
            <strong>{summary?.growthIntentPct == null ? "—" : `${summary.growthIntentPct}% investment leads`}</strong>
          </div>
        </article>
      </section>
      <section className="lower-grid">
        <article className="table-panel">
          <div className="table-header">
            <h2>Recent customers</h2>
            <button className="text-link" onClick={() => setPage("customers")}>
              View all customers <ArrowRight size={12} />
            </button>
          </div>
          <Table rows={recent.slice(0, 5)} onSelect={onSelect} />
        </article>
        <article className="panel">
          <div className="panel-head">
            <div>
              <div className="panel-title">Conversation signals</div>
              <div className="panel-subtitle">
                Estimated sentiment labels for customer messages
              </div>
            </div>
            <button className="text-link" onClick={() => setPage("reports")}>
              View reports <ArrowRight size={12} />
            </button>
          </div>
          <div className="activity-list">
            {(reports?.sentimentDistribution ?? [])
              .slice(0, 4)
              .map((item, i) => (
                <div className="activity-item" key={item.label}>
                  <span
                    className={`activity-icon ${i === 1 ? "purple" : i === 2 ? "amber" : ""}`}
                  >
                    <MessageCircle size={14} />
                  </span>
                  <div className="activity-copy">
                    <strong>{item.label}</strong> sentiment
                    <span className="activity-time">
                      {item.count} extracted turns · {item.percentage}% of
                      analyzed turns
                    </span>
                  </div>
                </div>
              ))}
            {!reports?.sentimentDistribution.length && (
              <p className="empty-copy">
                Estimated sentiment signals appear after the system
                processes customer messages.
              </p>
            )}
          </div>
        </article>
      </section>
    </>
  );
}
function CustomersPage({
  onSelect,
  rows,
  total,
  query,
  setQuery,
  intent,
  setIntent,
  skip,
  setSkip,
  summary,
}: {
  onSelect: (c: Customer) => void;
  rows: Customer[];
  total: number;
  query: string;
  setQuery: (q: string) => void;
  intent: string;
  setIntent: (i: string) => void;
  skip: number;
  setSkip: (n: number) => void;
  summary: DashboardSummary | null;
}) {
  const limit = 25;
  return (
    <>
      <Heading
        eyebrow="CUSTOMER DIRECTORY"
        title="Your customers"
        description="Search your customers and explore their WhatsApp conversations."
        actions={/*
          <Button
            primary
            onClick={() =>
              window.alert(
                "Customer export can be added once a download format is selected.",
              )
            }
          >
            <ArrowDownToLine size={15} /> Export customers
          </Button>
        */ undefined}
      />
      <section className="metrics-grid">
        <Metric
          label="Total customers"
          value={summary?.totalCustomers.toLocaleString() ?? "—"}
          change="Live"
          icon={Users}
        />
        <Metric
          label="Qualified leads"
          value={summary?.qualifiedLeads.toLocaleString() ?? "—"}
          change="Live"
          icon={Sparkles}
          tone="purple"
        />
        <Metric
          label="Buy intent"
          value={summary ? `${summary.buyIntentPct}%` : "—"}
          change="Live"
          icon={Home}
          tone="amber"
        />
        <Metric
          label="Needs attention"
          value={summary?.sentimentCounts.negative == null ? "—" : String(summary.sentimentCounts.negative)}
          change="Sentiment data unavailable"
          icon={Activity}
          tone="blue"
        />
      </section>
      <div className="table-panel">
        <div className="table-header">
          <h2>All customers</h2>
          <span className="muted">{total.toLocaleString()} customers</span>
        </div>
        <div className="table-toolbar">
          <label className="search-inline">
            <Search size={15} />
            <input
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setSkip(0);
              }}
              placeholder="Search by name, phone, or location"
            />
          </label>
          <label className="select-filter">
            <Filter size={13} />
            <select
              value={intent}
              onChange={(e) => {
                setIntent(e.target.value);
                setSkip(0);
              }}
            >
              <option value="all">All intents</option>
              <option>Buy property</option>
              <option>Rent property</option>
              <option>Sell property</option>
            </select>
          </label>
          <button
            className="button"
            onClick={() => {
              setIntent("all");
              setQuery("");
              setSkip(0);
            }}
          >
            <X size={14} /> Clear
          </button>
        </div>
        <Table rows={rows} onSelect={onSelect} />
        <div className="pagination">
          <span>
            Showing {total ? skip + 1 : 0}–{Math.min(skip + limit, total)} of{" "}
            {total} customers
          </span>
          <span>
            <button
              disabled={skip === 0}
              onClick={() => setSkip(Math.max(0, skip - limit))}
            >
              ‹
            </button>{" "}
            <b>{Math.floor(skip / limit) + 1}</b>{" "}
            <button
              disabled={skip + limit >= total}
              onClick={() => setSkip(skip + limit)}
            >
              ›
            </button>
          </span>
        </div>
      </div>
    </>
  );
}
function Reports({ report }: { report: DashboardReport | null }) {
  const intents = report?.intentDistribution ?? [];
  const purposes = report?.investmentPurpose ?? [];
  const sentiments = report?.sentimentDistribution ?? [];
  const chartPoints = report?.customerGrowth ?? [];
  const gradient = intents.length
    ? `conic-gradient(${intents.map((item, index) => `${["#258679", "#8470d1", "#d7a057", "#dce3e5"][index % 4]} ${index === 0 ? 0 : intents.slice(0, index).reduce((sum, v) => sum + v.percentage, 0)}% ${intents.slice(0, index + 1).reduce((sum, v) => sum + v.percentage, 0)}%`).join(",")})`
    : "conic-gradient(#e8edef 0 100%)";
  return (
    <>
      <Heading
        eyebrow="INSIGHTS & ANALYTICS"
        title="Reports"
        description="Understand customer demand, growth, and conversation quality."
      />
      <section className="metrics-grid">
        <Metric
          label="New customers"
          value={report?.newCustomers.toLocaleString() ?? "—"}
          change="Last 30 days"
          icon={Users}
        />
        <Metric
          label="Buy intent"
          value={report ? `${report.buyIntentPct}%` : "—"}
          change="Of identified leads"
          icon={Home}
          tone="purple"
        />
        <Metric
          label="Growth purpose"
          value={report?.growthIntentPct == null ? "—" : `${report.growthIntentPct}%`}
          change="Not available in backend data"
          icon={TrendingUp}
          tone="amber"
        />
        <Metric
          label="Avg. extraction estimate"
          value={
            report?.averageConfidence == null
              ? "—"
              : `${report.averageConfidence}%`
          }
          change="Extracted facts"
          icon={Sparkles}
          tone="blue"
        />
      </section>
      <section className="report-grid">
        <article className="panel report-panel">
          <div className="panel-title">Customer acquisition</div>
          <div className="panel-subtitle">
            New customers by day · last 30 days
          </div>
          {chartPoints.length ? (
            <>
              <div className="bar-chart">
                {chartPoints.map((point, i) => (
                  <span
                    key={`${point.label}-${i}`}
                    title={`${point.label}: ${point.count}`}
                    className={i % 7 === 6 ? "bar primary" : "bar"}
                    style={{
                      height: `${Math.max(2, (point.count / Math.max(1, ...chartPoints.map((v) => v.count))) * 185)}px`,
                    }}
                  />
                ))}
              </div>
              <div className="report-labels">
                <span>{chartPoints[0]?.label}</span>
                <span>
                  {chartPoints[Math.floor(chartPoints.length / 4)]?.label}
                </span>
                <span>
                  {chartPoints[Math.floor(chartPoints.length / 2)]?.label}
                </span>
                <span>
                  {chartPoints[Math.floor((chartPoints.length * 3) / 4)]?.label}
                </span>
                <span>{chartPoints.at(-1)?.label}</span>
              </div>
            </>
          ) : (
            <p className="empty-copy">No new customers in this period.</p>
          )}
        </article>
        <article className="panel report-panel">
          <div className="panel-title">Lead intent distribution</div>
          <div className="panel-subtitle">
            Intent detected across customer profiles
          </div>
          <div className="donut-wrap">
            <div className="donut" style={{ background: gradient }}>
              <span>
                {report?.totalCustomers ?? 0}
                <small>customers</small>
              </span>
            </div>
            <div className="donut-legend">
              {intents.map((item, i) => (
                <span key={item.label}>
                  <i className={["", "c2", "c3", "c4"][i % 4]} />
                  {item.label} · {item.percentage}%
                </span>
              ))}
              {!intents.length && <span>No intent data yet</span>}
            </div>
          </div>
        </article>
        <article className="panel report-panel">
          <div className="panel-title">Buy & growth signals</div>
          <div className="panel-subtitle">
            Extracted buying intent, investment purpose, and message tone
          </div>
          <div className="sentiment-bars report-sentiments">
            {[
              ["Buy intent", report?.buyIntentPct ?? 0, ""],
              ["Growth purpose", report?.growthIntentPct ?? null, ""],
              ...sentiments
                .slice(0, 2)
                .map((item) => [
                  `${item.label} tone`,
                  item.percentage,
                  "neutral-fill",
                ]),
            ].map(([label, value, tone]) => (
              <div className="sentiment-line" key={label as string}>
                <span>{label}</span>
                <div className="sent-track">
                  <i
                    className={tone as string}
                    style={{ width: `${value ?? 0}%` }}
                  />
                </div>
                <strong>{value == null ? "—" : `${value}%`}</strong>
              </div>
            ))}
          </div>
          <div className="purpose-list">
            {purposes.map((item) => (
              <span key={item.label}>
                {item.label}: <strong>{item.percentage}%</strong>
              </span>
            ))}
          </div>
          <p className="report-note">
            Labels combine model and keyword estimates and may not reflect a customer's actual sentiment.
          </p>
        </article>
        <article className="panel report-panel">
          <div className="panel-title">Extraction confidence</div>
          <div className="panel-subtitle">
            Unavailable until extraction confidence is calibrated against reviewed examples.
          </div>
          <div className="confidence-chart">
            {(report?.confidenceDistribution ?? []).map((item) => (
              <i
                key={item.label}
                title={`${item.label}: ${item.count} turns`}
                style={{ height: `${Math.max(4, item.percentage * 1.3)}px` }}
              />
            ))}
          </div>
          <p className="report-note">
            Average estimate across current extracted facts:{" "}
            <strong>
              {report?.averageConfidence == null
                ? "No data"
                : `${report.averageConfidence}%`}
            </strong>{" "}
            · Not calibrated against reviewed examples.
          </p>
        </article>
      </section>
    </>
  );
}
function CustomerProfile({
  customer,
  onBack,
}: {
  customer: Customer;
  onBack: () => void;
}) {
  const displayName = customerDisplayName(customer);
  const [chatSummary, setChatSummary] = useState<{ summary: string; messageCount: number; truncated: boolean } | null>(null);
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [summaryError, setSummaryError] = useState<string | null>(null);

  async function summarizeChat() {
    setSummaryLoading(true);
    setSummaryError(null);
    setChatSummary(null);
    try {
      setChatSummary(await dashboardApi.summarizeChat(customer.id));
    } catch (error) {
      setSummaryError(error instanceof Error ? error.message : "Could not summarize this chat.");
    } finally {
      setSummaryLoading(false);
    }
  }
  return (
    <>
      <div className="detail-top">
        <button
          className="back-link"
          onClick={onBack}
          aria-label="Back to customers"
        >
          <ArrowLeft size={16} />
        </button>
        <div className="detail-title">
          <h1>Customer profile</h1>
          <p>Customer details, conversation history, and insights</p>
        </div>
        {/* <Button>↻ &nbsp;Sync CRM</Button><Button primary>＋ &nbsp;Add note</Button> */}
      </div>
      <section className="customer-hero">
        <article className="customer-profile">
          <div className="hero-person">
            <Avatar customer={customer} />
            <div>
              <h2>{displayName}</h2>
              <p>
                {displayName !== customer.phone && customer.phone && (
                  <>{customer.phone} &nbsp;·&nbsp; </>
                )}
                {customer.email || "Email not shared"}
              </p>
            </div>
            <div className="person-actions">
              <Pill
                tone={
                  customer.intent === "Buy property"
                    ? "investment"
                    : customer.intent === "Rent property"
                      ? "rent"
                      : ""
                }
              >
                {customer.intent}
              </Pill>
              {/* <Pill tone={`crm-${customer.crm.toLowerCase()}`}>
                ● &nbsp;{customer.crm}
              </Pill> */}
            </div>
          </div>
          <div className="profile-facts">
            {[
              ["LOCATION", customer.location],
              ["BUDGET", customer.budget],
              ["CUSTOMER SINCE", shortDate(customer.joined)],
              ["LAST ACTIVE", relativeTime(customer.lastActive)],
            ].map(([a, b]) => (
              <div key={a}>
                <div className="fact-label">{a}</div>
                <div className="fact-value">{b}</div>
              </div>
            ))}
          </div>
        </article>
        {/* <article className="score-card">
          <div
            className="score-ring"
            style={{
              background: `conic-gradient(#198074 0 ${customer.confidence ?? 0}%,#e8efed ${customer.confidence ?? 0}% 100%)`,
            }}
          >
            <strong>{customer.confidence == null ? "—" : `${customer.confidence}%`}</strong>
          </div>
          <div className="score-copy">
            <strong>Extraction confidence unavailable</strong>
            <p>Scores are not calibrated against reviewed examples and cannot show reliability.</p>
          </div>
        </article> */}
      </section>
      <section className="customer-layout">
        <article className="panel chat-panel">
          <div className="chat-head">
            <div>
              <strong>WhatsApp conversation</strong>
              <small>
                <span className="online">●</span> &nbsp;Messages with{" "}
                {displayName}
              </small>
            </div>
            <button className="outline-button" onClick={summarizeChat} disabled={summaryLoading}>
              {summaryLoading ? "Summarizing…" : "Summarize chat"}
            </button>
          </div>
          {(summaryError || chatSummary) && <div className="chat-summary" role={summaryError ? "alert" : "status"}>
            {summaryError ? <p>{summaryError}</p> : chatSummary && <>
              <strong>Chat brief</strong>
              <p>{chatSummary.summary}</p>
              <small>Latest conversation · {chatSummary.messageCount} messages{chatSummary.truncated ? " · Earlier messages or long text omitted" : ""} · AI-generated, review before use</small>
            </>}
          </div>}
          <div className="chat-window">
            <div className="chat-date">Today</div>
            {customer.turns.map((turn, i) => (
              <div
                key={i}
                className={`message ${turn.direction === "outbound" ? "outbound" : ""}`}
              >
                <div className="bubble">{turn.content}</div>
                <div className="message-meta">
                  {turn.source === "HUMAN"
                    ? "Staff"
                    : turn.source === "AI"
                      ? "Varun"
                      : turn.direction === "outbound"
                        ? "Business"
                        : "Customer"}{" "}
                  ·{" "}
                  {new Date(turn.time).toLocaleTimeString([], {
                    hour: "numeric",
                    minute: "2-digit",
                  })}
                  {turn.sentiment && (
                    <>
                      <span className="turn-insight">● {turn.sentiment}</span>
                      {turn.confidence != null && (
                        <span className="confidence-mini">
                          {Math.round(turn.confidence)}% estimate
                        </span>
                      )}
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
          {/* <div className="chat-composer"><input placeholder="Conversation is read-only in this dashboard" disabled/><button disabled aria-label="Send message"><Send size={14}/></button></div> */}
        </article>
        <div className="side-stack">
          <article className="info-panel">
            <div className="info-title">
              Property requirements {/* <button>Edit</button> */}
            </div>
            <div className="requirement-grid">
              {[
                ["LEAD INTENT", customer.intent],
                ["TRANSACTION", customer.transactionType || "Not specified"],
                ["PROPERTY TYPE", customer.propertyType],
                ["PROPERTY SIZE", customer.size || "Not specified"],
                ["BEDROOMS", customer.bedrooms],
                ["PURPOSE", customer.purpose],
                ["TIMELINE", customer.timeline],
                // ["PAYMENT", customer.payment],
                ["LOCATION", customer.location],
                // ["COUNTRY", customer.country || "Not specified"],
                // ["EMIRATE", customer.emirate || "Not specified"],
                [
                  "LOCATION CONFIRMED",
                  customer.locationConfirmed ? "Confirmed" : "Not confirmed",
                ],
                [
                  "PREFERRED AREAS",
                  (customer.preferredLocations || []).join(", ") ||
                    "Not specified",
                ],
                // ["COMPLETION", customer.completionStatus || "Not specified"],
                [
                  "QUALIFICATION",
                  customer.qualificationStatus || "Not specified",
                ],
                [
                  "BUDGET MIN",
                  customer.budgetMin == null
                    ? "Not specified"
                    : `${customer.budgetCurrency || ""} ${customer.budgetMin.toLocaleString()}`,
                ],
                [
                  "BUDGET MAX",
                  customer.budgetMax == null
                    ? "Not specified"
                    : `${customer.budgetCurrency || ""} ${customer.budgetMax.toLocaleString()}`,
                ],
              ].map(([a, b]) => (
                <div key={a}>
                  <div className="req-label">{a}</div>
                  <div className="req-value">{b}</div>
                </div>
              ))}
              <div style={{ gridColumn: "1 / -1" }}>
                <div className="req-label">PREFERENCES</div>
                <div className="req-value">
                  {customer.preferences && Object.keys(customer.preferences).length > 0
                    ? historyValue(customer.preferences)
                    : "Not specified"}
                </div>
              </div>
            </div>
            <div className="property-tags">
              {[
                ...(customer.preferredLocations || []),
                ...(customer.preferredCommunities || []),
              ].map((tag) => (
                <span className="tag" key={`location-${tag}`}>
                  {tag}
                </span>
              ))}
              {customer.tags.map((tag) => (
                <span className="tag" key={tag}>
                  {tag}
                </span>
              ))}
            </div>
          </article>
          <article className="info-panel">
            <div className="history-heading">
              <div><div className="info-title">Field history</div><p>Recorded changes · newest first</p></div>
              <span className="history-count">{(customer.fieldHistory ?? []).length}</span>
            </div>
            {(customer.fieldHistory ?? []).length === 0 ? (
              <p className="history-empty">No recorded field changes yet.</p>
            ) : <div className="history-list" aria-label="Customer field history">
              {(customer.fieldHistory ?? []).map((item) => (
                <article className="history-entry" key={item.id}>
                  <div className="history-entry-head">
                    <div><strong>{historyLabels[item.field] ?? item.field.replaceAll("_", " ")}</strong><small>{item.entityType === "requirement" ? "Property requirement" : item.entityType === "portfolio_asset" ? "Portfolio property" : "Customer context"}</small></div>
                    <span className={`history-state ${item.supersededAt ? "" : "current"}`}>{item.supersededAt ? "Previous" : "Current"}</span>
                  </div>
                  <div className="history-values">
                    {item.previousValue != null && <div><span>Before</span><strong>{historyValue(item.previousValue)}</strong></div>}
                    <div><span>{item.previousValue == null ? "Recorded value" : "After"}</span><strong>{historyValue(item.value)}</strong></div>
                  </div>
                  <div className="history-meta">{historyDate(item.changedAt)} · {item.sourceType === "admin" ? "Staff update" : item.sourceType === "customer_message" ? "Customer message" : "Extracted from conversation"}</div>
                  {item.sourceMessage ? <details className="history-source"><summary>View source message</summary><blockquote>{item.sourceMessage}</blockquote>{item.sourceMessageAt && <small>{historyDate(item.sourceMessageAt)}</small>}</details> : <div className="history-no-source">Source message unavailable</div>}
                </article>
              ))}
            </div>}
            <p className="history-footnote">Only saved facts are shown. Older or unrecorded values may be missing.</p>
          </article>
          <article className="info-panel">
            <div className="info-title">
              Sentiment insights {/* <button>View trend →</button> */}
            </div>
            {customer.sentiment === "Unknown" ? (
              <p className="empty-copy">No sentiment estimates are available for recent messages.</p>
            ) : <div className="sentiment-bars">
              {[
                ["Positive", customer.sentimentBreakdown.positive ?? 0, ""],
                [
                  "Neutral",
                  customer.sentimentBreakdown.neutral ?? 0,
                  "neutral-fill",
                ],
                [
                  "Negative",
                  customer.sentimentBreakdown.negative ?? 0,
                  "negative-fill",
                ],
                [
                  "Frustrated",
                  customer.sentimentBreakdown.frustrated ?? 0,
                  "negative-fill",
                ],
              ].map(([label, value, tone]) => (
                <div className="sentiment-line" key={label as string}>
                  <span>{label}</span>
                  <div className="sent-track">
                    <i
                      className={tone as string}
                      style={{ width: `${value}%` }}
                    />
                  </div>
                  <strong>{value}%</strong>
                </div>
              ))}
            </div>}
            <p className="report-note">
              Latest labelled message:{" "}
              <Pill tone={customer.sentiment.toLowerCase()}>
                {customer.sentiment}
              </Pill>{" "}
              <br />Based on labelled messages among the latest 100 chat messages. Estimates combine model and simple keyword rules and may be inaccurate.
            </p>
          </article>
          {customer.notes || customer.portfolio?.length ? (
            <article className="info-panel">
              <div className="info-title">Customer notes & portfolio</div>
              {customer.notes && (
                <p className="customer-notes">{customer.notes}</p>
              )}
              {customer.portfolio?.map((item, index) => (
                <div
                  className="portfolio-item"
                  key={`${item.location}-${index}`}
                >
                  <strong>{item.propertyType || "Property"}</strong>
                  <span>
                    {item.location}
                    {item.estimatedValue != null
                      ? ` · ${item.currency || ""} ${item.estimatedValue.toLocaleString()}`
                      : ""}
                  </span>
                  <small>
                    {[item.status, item.intent].filter(Boolean).join(" · ")}
                  </small>
                </div>
              ))}
            </article>
          ) : null}
          {/* <article className="info-panel"><div className="info-title">CRM activity <button>Sync now →</button></div><div className="timeline"><div className="timeline-row"><i className="timeline-mark"/><div><strong>{customer.crm==='Synced'?'Customer synced to CRM':'CRM sync pending'}</strong><br/>{customer.crmExternalId?`CRM record ${customer.crmExternalId}`:(customer.crm==='Synced'?'Contact and requirements are up to date.':'Will retry on the next update.')}<br/><span>{customer.crmLastSyncedAt?shortDate(customer.crmLastSyncedAt):'No successful sync recorded'}</span></div></div><div className="timeline-row"><i className="timeline-mark muted"/><div><strong>Customer profile created</strong><br/>Added from WhatsApp conversation<br/><span>{customer.joined}</span></div></div></div></article>*/}
        </div>
      </section>
    </>
  );
}

function ReviewInbox() {
  const [tasks, setTasks] = useState<ReviewTask[]>([]);
  const [filter, setFilter] = useState("OPEN");
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    let active = true;
    const loadTasks = () =>
      dashboardApi
        .reviewTasks(filter)
        .then((result) => {
          if (active) {
            setTasks(result.items);
            setError("");
          }
        })
        .catch((e) => {
          if (active)
            setError(
              e instanceof Error ? e.message : "Could not load review tasks.",
            );
        });
    void loadTasks();
    const timer = window.setInterval(loadTasks, 15000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [filter, refresh]);

  async function act(
    task: ReviewTask,
    action: "take" | "reply" | "resume",
  ) {
    setBusy(`${task.id}:${action}`);
    setError("");
    try {
      if (action === "take")
        await dashboardApi.takeReviewTask(task.id, "Admin");
      if (action === "reply") {
        const text = (drafts[task.id] || "").trim();
        if (!text) throw new Error("Write a reply first.");
        await dashboardApi.sendHumanReply(task.id, text);
        setDrafts((current) => ({ ...current, [task.id]: "" }));
      }
      if (action === "resume") await dashboardApi.resumeAI(task.id);
      setRefresh((value) => value + 1);
    } catch (e) {
      setError(e instanceof Error ? e.message : "The action failed.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <>
      <Heading
        eyebrow="HUMAN REVIEW"
        title="Review inbox"
        description="Review qualified WhatsApp leads, reply as a human, or resume AI handling."
      />
      <section className="review-inbox">
        <div className="review-toolbar">
          <label>
            Task status{" "}
            <select value={filter} onChange={(e) => setFilter(e.target.value)}>
              <option value="OPEN">Open handovers</option>
            </select>
          </label>
          <button
            className="button"
            onClick={() => setRefresh((value) => value + 1)}
          >
            Refresh
          </button>
        </div>
        {error && (
          <div role="alert" className="api-error">
            {error}
          </div>
        )}
        {tasks.length === 0 ? (
          <div className="empty-state">No review tasks in this view.</div>
        ) : (
          tasks.map((task) => (
            <article className="review-card" key={task.id}>
              <div className="review-card-head">
                <div>
                  <h2>{task.name}</h2>
                  <p>
                    {task.phone} · {task.status.replace("_", " ")}
                  </p>
                </div>
                <span className="pill">{task.assignedTo || "Unassigned"}</span>
              </div>
              <p className="review-reason">{task.reason}</p>
              {task.latestCustomerMessage && (
                <div className="review-question">
                  <strong>Customer asked</strong>
                  <p>{task.latestCustomerMessage}</p>
                </div>
              )}
              <details>
                <summary>Customer requirements</summary>
                <pre>{JSON.stringify(task.requirements, null, 2)}</pre>
              </details>
              {task.status !== "COMPLETED" && (
                <>
                  <label className="review-field-label">
                    Reply directly as admin
                  </label>
                  <textarea
                    aria-label={`Reply to ${task.name}`}
                    value={drafts[task.id] || ""}
                    onChange={(e) =>
                      setDrafts((current) => ({
                        ...current,
                        [task.id]: e.target.value,
                      }))
                    }
                    placeholder="Write the WhatsApp reply…"
                    maxLength={4000}
                  />
                  <div className="review-actions">
                    <button
                      className="button"
                      disabled={busy !== null}
                      onClick={() => act(task, "take")}
                    >
                      {busy === `${task.id}:take` ? "Taking…" : "Take over"}
                    </button>
                    <button
                      className="button button-primary"
                      disabled={busy !== null}
                      onClick={() => act(task, "reply")}
                    >
                      {busy === `${task.id}:reply` ? "Sending…" : "Send reply"}
                    </button>
                    <button
                      className="button"
                      disabled={busy !== null}
                      onClick={() => act(task, "resume")}
                    >
                      {busy === `${task.id}:resume`
                        ? "Resuming…"
                        : "Complete & resume AI"}
                    </button>
                  </div>
                </>
              )}
            </article>
          ))
        )}
      </section>
    </>
  );
}

export default function Dashboard() {
  const [page, setPage] = useState<Page>("overview");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selected, setSelected] = useState<Customer | null>(null);
  const [query, setQuery] = useState("");
  const [intent, setIntent] = useState("all");
  const [skip, setSkip] = useState(0);
  const [toast, setToast] = useState("");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [report, setReport] = useState<DashboardReport | null>(null);
  const [pendingReviewCount, setPendingReviewCount] = useState(0);
  const [customerPage, setCustomerPage] = useState<CustomerPage>({
    items: [],
    total: 0,
    skip: 0,
    limit: 25,
  });
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [error, setError] = useState("");
  const activeLabel = selected?.name ?? pageLabels[page];
  const showToast = (message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(""), 2400);
  };
  const navigate = (target: Page) => {
    setSelectedId(null);
    setSelected(null);
    setPage(target);
    setMobileOpen(false);
  };
  const openCustomer = (customer: Customer) => {
    setSelectedId(customer.id);
    setSelected(customer);
  };
  const logout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      window.location.assign("/");
    }
  };
  const navItems: { key: Page; label: string; icon: typeof LayoutDashboard }[] =
    [
      { key: "overview", label: "Overview", icon: LayoutDashboard },
      { key: "customers", label: "Customers", icon: Users },
      { key: "reports", label: "Reports", icon: FileBarChart },
      /* {key:'conversations',label:'Conversations',icon:Inbox}, */ {
        key: "review_inbox",
        label: "Review inbox",
        icon: MessageCircle,
      },
      /* {key:'integrations',label:'Integrations',icon:ArrowUpRight}, */
    ];

  useEffect(() => {
    let active = true;
    Promise.all([dashboardApi.summary(), dashboardApi.reports()])
      .then(([summaryResult, reportResult]) => {
        if (active) {
          setSummary(summaryResult);
          setReport(reportResult);
          setError("");
        }
      })
      .catch((e) => {
        if (active)
          setError(
            e instanceof Error ? e.message : "Could not load dashboard data.",
          );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    const refreshPendingReviews = () =>
      dashboardApi
        .reviewTasks("OPEN", 200)
        .then((result) => {
          if (active) setPendingReviewCount(result.items.length);
        })
        .catch(() => {});
    void refreshPendingReviews();
    const timer = window.setInterval(refreshPendingReviews, 15000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(
      () => {
        const limit = page === "overview" ? 5 : 25;
        dashboardApi
          .customers({
            q: page === "customers" ? query : undefined,
            intent: page === "customers" ? intent : "all",
            skip: page === "customers" ? skip : 0,
            limit,
          })
          .then((result) => {
            if (active) {
              setCustomerPage(result);
              setError("");
            }
          })
          .catch((e) => {
            if (active)
              setError(
                e instanceof Error ? e.message : "Could not load customers.",
              );
          });
      },
      page === "customers" ? 220 : 0,
    );
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [page, query, intent, skip]);

  useEffect(() => {
    if (!selectedId) return;
    let active = true;
    setDetailLoading(true);
    dashboardApi
      .customer(selectedId)
      .then((result) => {
        if (active) {
          setSelected(result);
          setError("");
        }
      })
      .catch((e) => {
        if (active)
          setError(
            e instanceof Error ? e.message : "Could not load this customer.",
          );
      })
      .finally(() => {
        if (active) setDetailLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedId]);

  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileOpen ? "sidebar-open" : ""}`}>
        <a className="brand" href="#overview">
          <img src="/aureva-logo.png" alt="Aureva Realty" />
        </a>
        {/* <button className="workspace"><span className="workspace-avatar">R</span><span><strong>Rosewood Realty</strong><small>Workspace</small></span><ChevronDown size={14} className="workspace-chevron"/></button> */}
        <div className="nav-label">WORKSPACE</div>
        <nav className="main-nav" aria-label="Main navigation">
          {navItems.slice(0, 4).map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              className={`nav-item ${page === key && !selectedId ? "active" : ""}`}
              title={label}
              onClick={() => navigate(key)}
            >
              <Icon size={17} />
              {label}
              {key === "customers" && (
                <span className="nav-count">
                  {summary?.totalCustomers ?? "—"}
                </span>
              )}
              {key === "review_inbox" && pendingReviewCount > 0 && (
                <span className="nav-count">{pendingReviewCount}</span>
              )}
            </button>
          ))}
        </nav>
        {/* <div className="nav-label tools-label">MANAGE</div><nav className="main-nav">{navItems.slice(5).map(({key,label,icon:Icon})=><button key={key} className={`nav-item ${page===key?'active':''}`} title={label} onClick={()=>navigate(key)}><Icon size={17}/>{label}</button>)}</nav> */}
        <div className="sidebar-bottom">
          {/* <div className="help-card"><CircleHelp size={18}/><strong>Need a hand?</strong><p>Our team is here to help you get the most out of WABot.</p><button onClick={()=>showToast('Help center opened')}>Visit help center <ArrowUpRight size={12}/></button></div> */}
          <div className="profile">
            <span className="profile-avatar">
              <UserRound size={15} />
            </span>
            <span className="profile-copy">
              <strong>Admin</strong>
            </span>
            <button className="logout-button" onClick={logout} aria-label="Log out">
              <LogOut size={15} />
              <span>Log out</span>
            </button>
          </div>
        </div>
      </aside>
      {mobileOpen && (
        <button
          className="mobile-scrim"
          onClick={() => setMobileOpen(false)}
          aria-label="Close menu"
        />
      )}
      <main className="main-area">
        <header className="topbar">
          <div className="breadcrumbs">
            <button
              className="mobile-menu"
              onClick={() => setMobileOpen(!mobileOpen)}
              aria-label="Open menu"
            >
              <Menu size={19} />
            </button>
            <span>Workspace</span>
            <b>/</b>
            <strong>{activeLabel}</strong>
          </div>
          <div className="top-actions">
            <label className="global-search">
              <Search size={15} />
              <input
                placeholder="Search customers..."
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setSkip(0);
                  if (e.target.value) setPage("customers");
                }}
              />
              <kbd>⌘ K</kbd>
            </label>
            <button
              className="icon-button notification"
              aria-label={`${pendingReviewCount} open reviews`}
              onClick={() => navigate("review_inbox")}
            >
              <Bell size={17} />
              {pendingReviewCount > 0 && (
                <span className="notification-count">
                  {pendingReviewCount > 99 ? "99+" : pendingReviewCount}
                </span>
              )}
            </button>
            <span className="top-avatar">
              <UserRound size={14} />
            </span>
          </div>
        </header>
        <div className="page-root">
          {error && (
            <div role="alert" className="api-error">
              <strong>Dashboard data unavailable</strong>
              <span>{error}</span>
              <small>
                Confirm the FastAPI server, database, and frontend environment
                variables are configured.
              </small>
            </div>
          )}
          {selectedId ? (
            selected ? (
              <CustomerProfile
                key={selected.id}
                customer={selected}
                onBack={() => {
                  setSelectedId(null);
                  setSelected(null);
                }}
              />
            ) : (
              <div className="empty-state">
                {detailLoading
                  ? "Loading customer profile…"
                  : "Customer profile unavailable."}
              </div>
            )
          ) : page === "overview" ? (
            <Overview
              onSelect={openCustomer}
              setPage={setPage}
              summary={summary}
              reports={report}
              recent={customerPage.items}
            />
          ) : page === "customers" ? (
            <CustomersPage
              onSelect={openCustomer}
              rows={customerPage.items}
              total={customerPage.total}
              query={query}
              setQuery={setQuery}
              intent={intent}
              setIntent={setIntent}
              skip={skip}
              setSkip={setSkip}
              summary={summary}
            />
          ) : page === "reports" ? (
            <Reports report={report} />
          ) : page === "conversations" || page === "review_inbox" ? (
            <ReviewInbox />
          ) : null}
          {loading && (
            <div className="loading-note">
              Connecting to your customer data…
            </div>
          )}
        </div>
      </main>
      {toast && (
        <div role="status" className="toast">
          {toast}
        </div>
      )}
    </div>
  );
}
