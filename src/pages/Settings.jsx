import { Link } from "react-router-dom";
import SiteHeader from "../components/SiteHeader.jsx";
import { ROLE_LABELS, getCurrentUser } from "../utils/authStorage.js";

export default function Settings() {
  const currentUser = getCurrentUser();
  const role = currentUser?.role || "visitor";

  return (
    <main className="home-page">
      <SiteHeader />
      <section className="home-content">
        <h1 className="page-heading">Settings</h1>

        <div className="settings-card settings-personal-card">
          <h2 className="settings-section-title">Personal Information</h2>
          <div className="settings-row">
            <span className="settings-label">Name</span>
            <span className="settings-value">{currentUser?.fullName || "Visitor"}</span>
          </div>
          <div className="settings-row">
            <span className="settings-label">Email</span>
            <span className="settings-value">{currentUser?.email || "Not signed in"}</span>
          </div>
          <div className="settings-row">
            <span className="settings-label">Role</span>
            <span className={`profile-role-badge role-${role}`}>{ROLE_LABELS[role] || "Visitor"}</span>
          </div>

          <div className="settings-row">
            <span className="settings-label">Gender</span>
            <span className="settings-value">{currentUser?.gender || "Not set"}</span>
          </div>
          <div className="settings-row">
            <span className="settings-label">Batch</span>
            <span className="settings-value">{currentUser?.batch || "Not set"}</span>
          </div>
          <div className="settings-row">
            <span className="settings-label">Enrolled Program</span>
            <span className="settings-value">{currentUser?.enrolledProgram || "Not set"}</span>
          </div>
          <div className="settings-row">
            <span className="settings-label">Contact Number</span>
            <span className="settings-value">{currentUser?.contactNumber || "Not set"}</span>
          </div>
          {!currentUser && (
            <div className="settings-actions">
              <Link className="new-post-btn admin-link-btn" to="/login">
                Sign in
              </Link>
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
