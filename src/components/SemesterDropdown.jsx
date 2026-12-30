import { useEffect, useRef, useState } from "react";
import { SEMESTER_OPTIONS } from "../utils/notesStorage.js";

function ChevronIcon({ open }) {
  return (
    <svg
      className={`semester-dropdown-chevron${open ? " open" : ""}`}
      viewBox="0 0 16 16"
      aria-hidden="true"
    >
      <path d="m4 6 4 4 4-4" />
    </svg>
  );
}

export default function SemesterDropdown({
  value = "all",
  onChange,
  compact = false,
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    function handlePointerDown(event) {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setOpen(false);
      }
    }
    function handleKeyDown(event) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const selectedOption = SEMESTER_OPTIONS.find((option) => option.value === value);
  const buttonLabel = selectedOption ? `Semester: ${selectedOption.label}` : "Semester";

  function handleSelect(nextValue) {
    onChange(nextValue);
    setOpen(false);
  }

  return (
    <div className={`semester-dropdown${compact ? " compact" : ""}`} ref={containerRef}>
      <button
        type="button"
        className={`semester-dropdown-trigger${value !== "all" ? " filtered" : ""}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
      >
        <span>{buttonLabel}</span>
        <ChevronIcon open={open} />
      </button>

      {open && (
        <ul className="semester-dropdown-menu" role="listbox" aria-label="Select semester">
          <li role="option" aria-selected={value === "all"}>
            <button
              type="button"
              className={`semester-dropdown-option${value === "all" ? " active" : ""}`}
              onClick={() => handleSelect("all")}
            >
              <span>All Semesters</span>
            </button>
          </li>
          {SEMESTER_OPTIONS.map((option) => {
            const isSelected = value === option.value;
            return (
              <li key={option.value} role="option" aria-selected={isSelected}>
                <button
                  type="button"
                  className={`semester-dropdown-option${isSelected ? " active" : ""}`}
                  onClick={() => handleSelect(option.value)}
                >
                  <span>{option.value}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
