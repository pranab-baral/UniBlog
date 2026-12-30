import { Link, Navigate, useLocation } from "react-router-dom";
import SiteHeader from "./SiteHeader.jsx";
import { getStoredAuth } from "../utils/auth.js";

export default function ProtectedRoute({ allowedRoles, children }) {
  const location = useLocation();
  const { token, user } = getStoredAuth();

  if (!token || !user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  if (Array.isArray(allowedRoles) && !allowedRoles.includes(user.role)) {
    return (
      <main className="home-page">
        <SiteHeader />
        <section className="home-content">
          <div className="posts-empty-state">
            <h2>Access Denied</h2>
            <p>
              Your current role ({user.role}) does not have permission to view this page.
            </p>
            <div className="admin-denied-actions">
              <Link className="new-post-btn admin-link-btn" to="/home">
                Back to Home
              </Link>
              <Link className="post-cancel-btn admin-link-btn" to="/login">
                Switch Account
              </Link>
            </div>
          </div>
        </section>
      </main>
    );
  }

  return children;
}
