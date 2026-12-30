import { buildCsv, downloadCsv, type CsvSection } from "./csv.ts";
import { formatDate, formatDateTime } from "./timeRanges.ts";
import type { AnalyticsReport, TopPostRow, TrendPoint } from "./types.ts";

export type ExportKind = "full" | "overview" | "users" | "blogs" | "engagement" | "activity";

export const EXPORT_OPTIONS: { kind: ExportKind; label: string }[] = [
  { kind: "full", label: "Full Report" },
  { kind: "overview", label: "Overview" },
  { kind: "users", label: "User Analytics" },
  { kind: "blogs", label: "Blog Analytics" },
  { kind: "engagement", label: "Engagement Analytics" },
  { kind: "activity", label: "Recent Activity" },
];

function changePercent(value: number, previous: number | null): string {
  if (previous === null) return "";
  if (previous === 0) return value === 0 ? "0%" : "New";
  return `${Math.round(((value - previous) / previous) * 100)}%`;
}

function trendSection(title: string, trend: TrendPoint[], keys: string[], labels: string[]): CsvSection {
  return {
    title,
    header: ["Period", ...labels],
    rows: trend.map((point) => [point.label, ...keys.map((key) => Number(point[key]) || 0)]),
  };
}

function postSection(title: string, rows: TopPostRow[]): CsvSection {
  return {
    title,
    header: ["Rank", "Title", "Category", "Author", "Views", "Comments", "Likes"],
    rows: rows.map((row, index) => [
      index + 1, row.title, row.category, row.author, row.views, row.comments, row.likes,
    ]),
  };
}

function sectionsFor(report: AnalyticsReport, kind: ExportKind): CsvSection[] {
  switch (kind) {
    case "overview":
      return [{
        title: "Overview",
        header: ["Metric", "Value", "Previous Period", "Change"],
        rows: report.overview.map((stat) => [
          stat.label, stat.value, stat.previous ?? "", changePercent(stat.value, stat.previous),
        ]),
      }];
    case "users":
      return [
        {
          title: "User Summary",
          header: ["Metric", "Value"],
          rows: [
            ["Total Users", report.users.total],
            ["New Registrations", report.users.newUsers],
            ["Active Users", report.users.active],
            ["Inactive Users", report.users.inactive],
          ],
        },
        trendSection("User Registrations", report.users.registrationsTrend, ["registrations"], ["Registrations"]),
        {
          title: "User Role Distribution",
          header: ["Role", "Users"],
          rows: report.users.roleDistribution.map((item) => [item.name, item.value]),
        },
      ];
    case "blogs":
      return [
        trendSection("Blog Publishing Trend", report.blogs.publishingTrend, ["submitted", "published"], ["Submitted", "Published"]),
        {
          title: "Popular Categories",
          header: ["Category", "Posts", "Views"],
          rows: report.blogs.categories.map((item) => [item.name, item.posts, item.views]),
        },
        postSection("Top 5 Most Viewed Blogs", report.blogs.topViewed),
        postSection("Most Commented Posts", report.blogs.mostCommented),
      ];
    case "engagement":
      return [
        trendSection("Engagement Trend", report.engagement.trend, ["views", "likes", "comments"], ["Views", "Likes", "Comments"]),
        {
          title: "Interaction Breakdown",
          header: ["Interaction", "Count"],
          rows: report.engagement.breakdown.map((item) => [item.name, item.value]),
        },
        {
          title: "Engagement Metrics",
          header: ["Metric", "Value"],
          rows: [
            ["Average Views per Viewed Post", report.engagement.avgViewsPerPost],
            ["Average Comments per Viewed Post", report.engagement.avgCommentsPerPost],
            ["Engagement Rate (%)", report.engagement.engagementRate],
            ["Interactions per Active User", report.engagement.interactionsPerActiveUser],
          ],
        },
      ];
    case "activity":
      return [{
        title: "Recent Activity",
        header: ["Time", "Type", "User", "Activity"],
        rows: report.recentActivity.map((item) => [
          formatDateTime(item.timestamp), item.kind, item.actor, item.description,
        ]),
      }];
    case "full":
      return EXPORT_OPTIONS.filter((option) => option.kind !== "full").flatMap((option) =>
        sectionsFor(report, option.kind)
      );
  }
}

export function exportAnalyticsReport(
  report: AnalyticsReport,
  kind: ExportKind,
  rangeLabel: string
): void {
  const label = EXPORT_OPTIONS.find((option) => option.kind === kind)?.label ?? "Report";
  const meta = [
    ["UniBlog Analytics Report", label],
    ["Period", rangeLabel],
    ["From", formatDate(report.window.start)],
    ["To", formatDate(Math.min(Date.now(), report.window.end - 1))],
    ["Generated", formatDateTime(Date.now())],
  ];
  const stamp = new Date().toISOString().slice(0, 10);
  const slug = label.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const range = rangeLabel.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  downloadCsv(`uniblog-${slug}-${range}-${stamp}.csv`, buildCsv(meta, sectionsFor(report, kind)));
}
