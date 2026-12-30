import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import symbol from "../assets/symbol.svg";
import { ROLE_LABELS, getCurrentUser, logoutUser } from "../utils/authStorage.js";

function SearchIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="11" cy="11" r="6.5" />
      <path d="m16 16 4.2 4.2" />
    </svg>
  );
}

function UserIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="8" r="3.2" />
      <path d="M5.8 19c.7-3.4 3-5.2 6.2-5.2s5.5 1.8 6.2 5.2" />
    </svg>
  );
}

export default function SiteHeader({
  searchQuery,
  onSearchChange,
  searchPlaceholder,
} = {}) {
  const location = useLocation();
  const navigate = useNavigate();
  const [internalQuery, setInternalQuery] = useState("");
  const query = searchQuery !== undefined ? searchQuery : internalQuery;
  const handleQueryChange = onSearchChange || setInternalQuery;
  const [profileOpen, setProfileOpen] = useState(false);
  const profileMenuRef = useRef(null);

  const defaultPlaceholder =
    location.pathname === "/notes"
      ? "Search notes..."
      : location.pathname === "/admin"
        ? "Search users & notes..."
        : "Search articles...";
  const resolvedPlaceholder = searchPlaceholder || defaultPlaceholder;

  useEffect(() => {
    if (!profileOpen) return;
    function handlePointerDown(event) {
      if (profileMenuRef.current && !profileMenuRef.current.contains(event.target)) {
        setProfileOpen(false);
      }
    }
    function handleKeyDown(event) {
      if (event.key === "Escape") {
        setProfileOpen(false);
      }
    }
    document.addEventListener("mousedown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [profileOpen]);

  const user = getCurrentUser() || location.state?.registeredUser || null;
  const role = user?.role || "visitor";
  const roleLabel = ROLE_LABELS[role] || "Visitor";
  const isSignedIn = Boolean(user?.email);

  function handleNavigate(path) {
    setProfileOpen(false);
    navigate(path, { state: location.state });
  }

  function handleLogout() {
    logoutUser();
    setProfileOpen(false);
    navigate("/login", { replace: true });
  }

  return (
    <header className="home-header">
      <div className="header-inner">
        <Link className="brand" to="/home" aria-label="UniBlog home">
          <img src={symbol} alt="" />
        </Link>

        <nav className="main-nav" aria-label="Main navigation">
          {(role === "admin" || role === "subadmin") && (
            <Link className={location.pathname === "/admin" ? "active" : ""} to="/admin">
              Dashboard
            </Link>
          )}
          {(role === "admin" || role === "subadmin") && (
            <Link
              className={location.pathname === "/admin/approvals" ? "active" : ""}
              to="/admin/approvals"
            >
              Post Approvals
            </Link>
          )}
          {(role === "admin" || role === "subadmin") && (
            <Link
              className={location.pathname === "/admin/analytics" ? "active" : ""}
              to="/admin/analytics"
            >
              Analytics
            </Link>
          )}
          <Link className={location.pathname === "/home" ? "active" : ""} to="/home">
            Home
          </Link>
          {role !== "visitor" && (
            <>
              <Link className={location.pathname === "/my-posts" ? "active" : ""} to="/my-posts">
                My Posts
              </Link>
              <Link className={location.pathname === "/notes" ? "active" : ""} to="/notes">
                Notes
              </Link>
              <Link className={location.pathname === "/saved" ? "active" : ""} to="/saved">
                Saved
              </Link>
            </>
          )}
        </nav>

        <label className="search-box">
          <SearchIcon />
          <input
            type="search"
            value={query}
            onChange={(event) => handleQueryChange(event.target.value)}
            placeholder={resolvedPlaceholder}
            aria-label={resolvedPlaceholder}
          />
          {query && (
            <button
              type="button"
              className="search-clear-btn"
              aria-label="Clear search"
              onClick={() => handleQueryChange("")}
            >
              ×
            </button>
          )}
        </label>

        <div className="profile-menu" ref={profileMenuRef}>
          <button
            className="profile-button"
            type="button"
            aria-label="Open profile menu"
            aria-expanded={profileOpen}
            aria-controls="profile-panel"
            onClick={() => setProfileOpen((open) => !open)}
          >
            <UserIcon />
            <span>{user?.fullName || "Visitor"}</span>
            <span className={`profile-role-badge role-${role}`}>{roleLabel}</span>
            <svg className="chevron" viewBox="0 0 16 16" aria-hidden="true">
              <path d="m4 6 4 4 4-4" />
            </svg>
          </button>
          {profileOpen && (
            <section className="profile-panel" id="profile-panel" aria-label="Profile details">
              <div className="profile-avatar" aria-hidden="true">
                {user?.fullName?.trim()?.charAt(0)?.toUpperCase() || <UserIcon />}
              </div>
              <div className="profile-details">
                <p className="profile-name">{user?.fullName || "Visitor"}</p>
                <p className="profile-email">{user?.email || "Browsing as visitor"}</p>
                <span className={`profile-role-badge role-${role}`}>{roleLabel}</span>
              </div>
              <div className="profile-actions">
                {role === "admin" && (
                  <button
                    className={`profile-action${location.pathname === "/roles" ? " active" : ""}`}
                    type="button"
                    onClick={() => handleNavigate("/roles")}
                  >
                    Role &amp; Email Management
                  </button>
                )}
                {isSignedIn ? (
                  <>
                    <button
                      className={`profile-action${location.pathname === "/settings" ? " active" : ""}`}
                      type="button"
                      onClick={() => handleNavigate("/settings")}
                    >
                      Settings
                    </button>
                    <button className="profile-action logout-button" type="button" onClick={handleLogout}>
                      Log out
                    </button>
                  </>
                ) : (
                  <button
                    className="profile-action"
                    type="button"
                    onClick={() => handleNavigate("/login")}
                  >
                    Sign in
                  </button>
                )}
              </div>
            </section>
          )}
        </div>
      </div>
    </header>
  );
}
