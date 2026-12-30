import { DATE_RANGE_OPTIONS } from "../../analytics/timeRanges.ts";
import type { CustomDateRange, DateRangeKey } from "../../analytics/types.ts";

interface DateRangeFilterProps {
  value: DateRangeKey;
  onChange: (range: DateRangeKey) => void;
  customRange: CustomDateRange;
  onCustomChange: (range: CustomDateRange) => void;
}

export default function DateRangeFilter({
  value,
  onChange,
  customRange,
  onCustomChange,
}: DateRangeFilterProps) {
  return (
    <div className="analytics-range-control">
      <div className="analytics-range-filter" role="group" aria-label="Date range">
        {DATE_RANGE_OPTIONS.map((option) => (
          <button
            key={option.key}
            type="button"
            className={value === option.key ? "active" : ""}
            aria-pressed={value === option.key}
            onClick={() => onChange(option.key)}
          >
            {option.label}
          </button>
        ))}
      </div>
      {value === "custom" && (
        <div className="analytics-custom-range" aria-label="Custom date range">
          <label>
            From
            <input
              type="date"
              value={customRange.start}
              max={customRange.end || undefined}
              onChange={(event) =>
                onCustomChange({ ...customRange, start: event.target.value })
              }
            />
          </label>
          <label>
            To
            <input
              type="date"
              value={customRange.end}
              min={customRange.start || undefined}
              onChange={(event) =>
                onCustomChange({ ...customRange, end: event.target.value })
              }
            />
          </label>
        </div>
      )}
    </div>
  );
}
