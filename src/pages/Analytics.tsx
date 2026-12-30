import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import SiteHeader from "../components/SiteHeader.jsx";
import ChartCard from "../components/analytics/ChartCard.tsx";
import ComparisonBarChart from "../components/analytics/ComparisonBarChart.tsx";
import DataTable, { type DataTableColumn } from "../components/analytics/DataTable.tsx";
import DateRangeFilter from "../components/analytics/DateRangeFilter.tsx";
import DonutChart from "../components/analytics/DonutChart.tsx";
import ExportMenu from "../components/analytics/ExportMenu.tsx";
import MetricList from "../components/analytics/MetricList.tsx";
import RecentActivityList from "../components/analytics/RecentActivityList.tsx";
import StatCard from "../components/analytics/StatCard.tsx";
import TrendLineChart from "../components/analytics/TrendLineChart.tsx";
import { CHART_COLORS } from "../components/analytics/chartTheme.ts";
import { buildAnalyticsReport } from "../analytics/calculations.ts";
import { loadAnalyticsDataset } from "../analytics/dataSource.ts";
import { exportAnalyticsReport, type ExportKind } from "../analytics/reportExport.ts";
import { formatDate, getRangeLabel } from "../analytics/timeRanges.ts";
import type {
  CustomDateRange,
  DateRangeKey,
  TopPostRow,
} from "../analytics/types.ts";
import { getCurrentUser } from "../utils/authStorage.js";
import { NOTES_CHANGED_EVENT } from "../utils/notesStorage.js";
import { POSTS_CHANGED_EVENT } from "../utils/postStorage.js";
import "../components/analytics/analytics.css";

const [NAVY, BLUE, SKY, SLATE] = CHART_COLORS;

const SECTIONS = [
  { id: "analytics-overview", label: "Overview" },
  { id: "analytics-users", label: "Users" },
  { id: "analytics-blogs", label: "Blogs" },
  { id: "analytics-engagement", label: "Engagement" },
  { id: "analytics-activity", label: "Activity" },
];

const TOP_BLOG_COLUMNS: DataTableColumn<TopPostRow>[] = [
  { header: "#", render: (_, index) => index + 1 },
  { header: "Blog Title", render: (row) => <span className="analytics-cell-title">{row.title}</span> },
  { header: "Category", render: (row) => row.category },
  { header: "Author", render: (row) => row.author },
  { header: "Views", align: "right", render: (row) => row.views.toLocaleString() },
  { header: "Comments", align: "right", render: (row) => row.comments.toLocaleString() },
  { header: "Likes", align: "right", render: (row) => row.likes.toLocaleString() },
];

function hasValues(points: Record<string, unknown>[], keys: string[]): boolean {
  return points.some((point) => keys.some((key) => Number(point[key]) > 0));
}

function scrollToSection(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
}

export default function Analytics() {
  const currentUser = getCurrentUser();
  const navigate = useNavigate();
  const isAdmin = currentUser?.role === "admin" || currentUser?.role === "subadmin";
  const [range, setRange] = useState<DateRangeKey>("30d");
  const [customRange, setCustomRange] = useState<CustomDateRange>({ start: "", end: "" });
  const [snapshot, setSnapshot] = useState(() => ({
    now: Date.now(),
    dataset: isAdmin ? loadAnalyticsDataset() : null,
  }));

  const reload = useCallback(() => {
    setSnapshot({ now: Date.now(), dataset: loadAnalyticsDataset() });
  }, []);

  useEffect(() => {
    if (!isAdmin) return;
    window.addEventListener(POSTS_CHANGED_EVENT, reload);
    window.addEventListener(NOTES_CHANGED_EVENT, reload);
    window.addEventListener("storage", reload);
    return () => {
      window.removeEventListener(POSTS_CHANGED_EVENT, reload);
      window.removeEventListener(NOTES_CHANGED_EVENT, reload);
      window.removeEventListener("storage", reload);
    };
  }, [isAdmin, reload]);

  const report = useMemo(
    () =>
      snapshot.dataset
        ? buildAnalyticsReport(snapshot.dataset, range, snapshot.now, customRange)
        : null,
    [snapshot, range, customRange]
  );

  function handleRangeChange(nextRange: DateRangeKey) {
    if (nextRange === "custom" && (!customRange.start || !customRange.end)) {
      const end = new Date();
      const start = new Date(end);
      start.setDate(start.getDate() - 29);
      const toInputDate = (date: Date) =>
        `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(
          date.getDate()
        ).padStart(2, "0")}`;
      setCustomRange({ start: toInputDate(start), end: toInputDate(end) });
    }
    setRange(nextRange);
  }

  function handleExport(kind: ExportKind) {
    if (report) exportAnalyticsReport(report, kind, getRangeLabel(range, customRange));
  }

  if (!isAdmin || !report) {
    return (
      <main className="home-page">
        <SiteHeader />
        <section className="home-content">
          <div className="posts-empty-state">
            <h2>Admin Access Required</h2>
            <p>Only administrators and sub-admins can view the analytics dashboard.</p>
            <div className="admin-denied-actions">
              <Link className="new-post-btn admin-link-btn" to="/home">
                Back to Home
              </Link>
              <Link className="post-cancel-btn admin-link-btn" to="/login">
                Sign in as Admin
              </Link>
            </div>
          </div>
        </section>
      </main>
    );
  }

  const periodText = `${formatDate(report.window.start)} – ${formatDate(
    Math.min(snapshot.now, report.window.end - 1)
  )}`;

  return (
    <main className="home-page">
      <SiteHeader />
      <section className="home-content analytics-page">
        <div className="analytics-header">
          <div>
            <h1>Analytics Dashboard</h1>
            <p>
              Insights across users, blogs, engagement, and academic notes · {periodText}
            </p>
          </div>
          <div className="analytics-header-actions">
            <DateRangeFilter
              value={range}
              onChange={handleRangeChange}
              customRange={customRange}
              onCustomChange={setCustomRange}
            />
            <ExportMenu onExport={handleExport} />
          </div>
        </div>

        <div className="analytics-toolbar">
          <nav className="analytics-section-nav" aria-label="Analytics sections">
            {SECTIONS.map((section) => (
              <button key={section.id} type="button" onClick={() => scrollToSection(section.id)}>
                {section.label}
              </button>
            ))}
          </nav>
        </div>

        <section id="analytics-overview" className="analytics-section" aria-label="Overview">
          <div className="analytics-stat-grid">
            {report.overview.map((stat) => (
              <StatCard
                key={stat.key}
                stat={stat}
                onClick={
                  stat.key === "pending"
                    ? () => navigate("/admin?review=posts")
                    : stat.key === "pendingNotes"
                      ? () => navigate("/admin?review=notes")
                      : undefined
                }
              />
            ))}
          </div>
        </section>

        <section id="analytics-users" className="analytics-section">
          <h2 className="analytics-section-title">User Analytics</h2>
          <div className="analytics-grid">
            <ChartCard
              title="User Registrations"
              subtitle="New accounts registered over time"
              className="span-2"
              isEmpty={!hasValues(report.users.registrationsTrend, ["registrations"])}
            >
              <TrendLineChart
                data={report.users.registrationsTrend}
                series={[{ key: "registrations", label: "Registrations", color: NAVY }]}
              />
            </ChartCard>
            <ChartCard title="Active vs Inactive Users" subtitle="Users with activity in this period">
              <DonutChart data={report.users.activity} centerLabel="Users" colors={[NAVY, "#d9e6e3"]} />
              <MetricList
                items={[
                  { label: "Total users", value: report.users.total },
                  { label: "New registrations", value: report.users.newUsers },
                  { label: "Active", value: report.users.active },
                  { label: "Inactive", value: report.users.inactive },
                ]}
              />
            </ChartCard>
            <ChartCard
              title="User Role Distribution"
              subtitle="All registered users by role"
              isEmpty={report.users.roleDistribution.length === 0}
            >
              <DonutChart data={report.users.roleDistribution} centerLabel="Users" />
            </ChartCard>
          </div>
        </section>

        <section id="analytics-blogs" className="analytics-section">
          <h2 className="analytics-section-title">Blog Analytics</h2>
          <div className="analytics-grid">
            <ChartCard
              title="Blog Publishing Trend"
              subtitle="Posts submitted vs published"
              isEmpty={!hasValues(report.blogs.publishingTrend, ["submitted", "published"])}
            >
              <TrendLineChart
                data={report.blogs.publishingTrend}
                series={[
                  { key: "submitted", label: "Submitted", color: SKY },
                  { key: "published", label: "Published", color: NAVY },
                ]}
              />
            </ChartCard>
            <ChartCard
              title="Popular Categories"
              subtitle="Posts and views per category"
              isEmpty={report.blogs.categories.length === 0}
            >
              <ComparisonBarChart
                data={report.blogs.categories}
                categoryKey="name"
                series={[
                  { key: "views", label: "Views", color: NAVY },
                  { key: "posts", label: "Posts", color: SKY },
                ]}
              />
            </ChartCard>
            <ChartCard title="Top 5 Most Viewed Blogs" className="span-2 analytics-table-card">
              <DataTable
                columns={TOP_BLOG_COLUMNS}
                rows={report.blogs.topViewed}
                getRowKey={(row) => row.id}
                emptyText="No blog views in this period."
              />
            </ChartCard>
            <ChartCard
              title="Most Commented Posts"
              subtitle="Comments received in this period"
              className="span-2"
              isEmpty={report.blogs.mostCommented.length === 0}
              emptyText="No comments in this period."
            >
              <ComparisonBarChart
                data={report.blogs.mostCommented}
                categoryKey="title"
                horizontal
                height={Math.max(160, report.blogs.mostCommented.length * 48)}
                series={[{ key: "comments", label: "Comments", color: BLUE }]}
              />
            </ChartCard>
          </div>
        </section>

        <section id="analytics-engagement" className="analytics-section">
          <h2 className="analytics-section-title">Engagement Analytics</h2>
          <div className="analytics-grid">
            <ChartCard
              title="Engagement Over Time"
              subtitle="Click a legend item to show or hide a series"
              className="span-2"
              isEmpty={!hasValues(report.engagement.trend, ["views", "likes", "comments"])}
            >
              <TrendLineChart
                data={report.engagement.trend}
                series={[
                  { key: "views", label: "Views", color: NAVY },
                  { key: "likes", label: "Likes", color: BLUE },
                  { key: "comments", label: "Comments", color: SLATE },
                ]}
              />
            </ChartCard>
            <ChartCard
              title="User Interactions"
              subtitle="All interactions in this period"
              isEmpty={report.engagement.breakdown.every((item) => item.value === 0)}
            >
              <ComparisonBarChart
                data={report.engagement.breakdown}
                categoryKey="name"
                height={240}
                series={[{ key: "value", label: "Interactions", color: NAVY }]}
              />
            </ChartCard>
            <ChartCard title="Engagement Metrics" subtitle="Averages for this period">
              <MetricList
                items={[
                  { label: "Avg. views per viewed blog", value: report.engagement.avgViewsPerPost },
                  { label: "Avg. comments per viewed blog", value: report.engagement.avgCommentsPerPost },
                  { label: "Engagement rate (likes + comments / views)", value: `${report.engagement.engagementRate}%` },
                  { label: "Interactions per active user", value: report.engagement.interactionsPerActiveUser },
                ]}
              />
            </ChartCard>
          </div>
        </section>

        <section id="analytics-activity" className="analytics-section">
          <h2 className="analytics-section-title">Recent Activity</h2>
          <div className="analytics-chart-card">
            <RecentActivityList items={report.recentActivity} now={snapshot.now} />
          </div>
        </section>
      </section>
    </main>
  );
}
