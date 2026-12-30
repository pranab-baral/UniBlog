const STATUS_META = {
  draft: {
    label: "Draft",
    className: "bg-slate-100 text-slate-700 border border-slate-200",
  },
  pending: {
    label: "Pending",
    className: "bg-amber-50 text-amber-700 border border-amber-200",
  },
  approved: {
    label: "Approved",
    className: "bg-emerald-50 text-emerald-700 border border-emerald-200",
  },
  rejected: {
    label: "Rejected",
    className: "bg-red-50 text-red-700 border border-red-200",
  },
  changes_requested: {
    label: "Changes Requested",
    className: "bg-blue-50 text-blue-700 border border-blue-200",
  },
};

export function PostStatusBadge({ status }) {
  const meta = STATUS_META[status] || STATUS_META.draft;
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${meta.className}`}
    >
      {meta.label}
    </span>
  );
}
