import { useEffect, useRef, useState } from "react";
import { EXPORT_OPTIONS, type ExportKind } from "../../analytics/reportExport.ts";

interface ExportMenuProps {
  onExport: (kind: ExportKind) => void;
}

export default function ExportMenu({ onExport }: ExportMenuProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function handlePointerDown(event: MouseEvent) {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  return (
    <div className="analytics-export" ref={containerRef}>
      <button
        type="button"
        className="analytics-export-btn"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 4v11" />
          <path d="m7 10 5 5 5-5" />
          <path d="M5 20h14" />
        </svg>
        Export Reports
      </button>
      {open && (
        <ul className="analytics-export-menu" role="menu">
          {EXPORT_OPTIONS.map((option) => (
            <li key={option.kind} role="none">
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onExport(option.kind);
                  setOpen(false);
                }}
              >
                {option.label}
                <span>CSV</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
