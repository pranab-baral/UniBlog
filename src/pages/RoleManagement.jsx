import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import SiteHeader from "../components/SiteHeader.jsx";
import { PasswordToggleButton } from "../components/PasswordToggleButton.jsx";
import { ROLES, ROLE_LABELS, getCurrentUser } from "../utils/authStorage.js";
import {
  createUserByAdmin,
  deleteUserByAdmin,
  fetchUsers,
  updateUserByAdmin,
  updateUserStatusByAdmin,
} from "../utils/auth.js";

const PROFILE_PROGRAM_OPTIONS = [
  "Bridge course in mathematics (Six months)",
  "Diploma in Community Counseling",
  "B.Tech Ed in Information Technology",
  "B.Ed Mathematics",
  "Bachelor in Chinese Language Teaching (CLT)",
  "BA (English Studies)- BEd (TESOL)",
  "BEd TCSOL with TESOL Minor.",
  "Bed in Basic and Early Education",
  "Post-Graduate Diploma in Education - Technical Vocational Instruction (PGDE-TVI)",
  "PGDE in Yakthung Language Teaching (PGDE-YLT)",
  "PGDE in Maithili Language Teaching (PGDE-MLT)",
  "PGD (Educational Management)",
  "PGD (Primary Education)",
  "PGD (Early Childhood Development)",
  "PGDE STEAM Leadership",
  "PGD Inclusive and Special Needs Education",
  "Post-Graduate Diploma in Tamang Language Teaching",
];

function PlusIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 5v14" />
      <path d="M5 12h14" />
    </svg>
  );
}

export default function RoleManagement() {
  const currentUser = getCurrentUser();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [confirmRemoveId, setConfirmRemoveId] = useState(null);
  const [feedback, setFeedback] = useState({ type: "", message: "" });
  const [editingUser, setEditingUser] = useState(null);
  const [profileForm, setProfileForm] = useState({
    fullName: "",
    username: "",
    email: "",
    gender: "",
    batch: "",
    enrolledProgram: "",
    contactNumber: "",
  });

  // Add User modal state
  const [addUserOpen, setAddUserOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [fullName, setFullName] = useState("");
  const [role, setRole] = useState("contributor");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [userFormError, setUserFormError] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const loadUsersFromApi = useCallback(async () => {
    if (currentUser?.role !== "admin") return;
    setLoading(true);
    try {
      const data = await fetchUsers({ search: searchQuery, role: roleFilter });
      setUsers(Array.isArray(data.users) ? data.users : []);
    } catch (error) {
      setFeedback({ type: "error", message: error.message || "Failed to load users." });
    } finally {
      setLoading(false);
    }
  }, [currentUser?.role, roleFilter, searchQuery]);

  useEffect(() => {
    loadUsersFromApi();
  }, [loadUsersFromApi]);

  useEffect(() => {
    if (!addUserOpen && !editingUser) return;
    function handleKeyDown(event) {
      if (event.key === "Escape") {
        setAddUserOpen(false);
        setEditingUser(null);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [addUserOpen, editingUser]);

  function openAddUserModal() {
    setUserFormError("");
    setEmail("");
    setUsername("");
    setFullName("");
    setRole("contributor");
    setPassword("");
    setShowPassword(false);
    setProfileForm({
      fullName: "",
      username: "",
      email: "",
      gender: "",
      batch: "",
      enrolledProgram: "",
      contactNumber: "",
    });
    setAddUserOpen(true);
  }

  function closeAddUserModal() {
    setAddUserOpen(false);
    setUserFormError("");
  }

  async function handleAddUser(event) {
    event.preventDefault();
    if (isSaving) return;
    setUserFormError("");
    setIsSaving(true);
    try {
      const data = await createUserByAdmin({
        email: email.trim().toLowerCase(),
        username: username.trim().toLowerCase() || undefined,
        role,
        fullName: fullName.trim(),
        password,
        gender: profileForm.gender,
        batch: profileForm.batch,
        enrolledProgram: profileForm.enrolledProgram,
        contactNumber: profileForm.contactNumber,
      });
      setAddUserOpen(false);
      setFeedback({
        type: "success",
        message: `Added ${data.user.username || data.user.email} as ${ROLE_LABELS[data.user.role]}.`,
      });
      await loadUsersFromApi();
    } catch (error) {
      setUserFormError(error.message || "Could not create user.");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleRoleChange(targetUser, nextRole) {
    try {
      await updateUserByAdmin(targetUser._id, { role: nextRole });
      setFeedback({
        type: "success",
        message: `Updated ${targetUser.username || targetUser.email} to ${ROLE_LABELS[nextRole]}.`,
      });
      await loadUsersFromApi();
    } catch (error) {
      setFeedback({ type: "error", message: error.message || "Could not update role." });
    }
  }

  async function handleToggleStatus(targetUser) {
    try {
      const nextActive = !targetUser.isActive;
      await updateUserStatusByAdmin(targetUser._id, nextActive);
      setFeedback({
        type: "success",
        message: `${targetUser.username || targetUser.email} is now ${nextActive ? "Active" : "Inactive"}.`,
      });
      await loadUsersFromApi();
    } catch (error) {
      setFeedback({ type: "error", message: error.message || "Could not update account status." });
    }
  }

  async function handleRemove(targetUser) {
    setConfirmRemoveId(null);
    try {
      await deleteUserByAdmin(targetUser._id);
      setFeedback({
        type: "success",
        message: `Removed ${targetUser.username || targetUser.email} from the system.`,
      });
      await loadUsersFromApi();
    } catch (error) {
      setFeedback({ type: "error", message: error.message || "Could not remove user." });
    }
  }

  function openProfileEditor(targetUser) {
    setProfileForm({
      fullName: targetUser.fullName || "",
      username: targetUser.username || "",
      email: targetUser.email || "",
      gender: targetUser.gender || "",
      batch: targetUser.batch || "",
      enrolledProgram: targetUser.enrolledProgram || "",
      contactNumber: targetUser.contactNumber || "",
    });
    setEditingUser(targetUser);
  }

  async function handleProfileSave(event) {
    event.preventDefault();
    if (!editingUser || isSaving) return;
    setIsSaving(true);
    try {
      await updateUserByAdmin(editingUser._id, {
        fullName: profileForm.fullName.trim(),
        username: profileForm.username.trim().toLowerCase(),
        email: profileForm.email.trim().toLowerCase(),
        gender: profileForm.gender,
        batch: profileForm.batch,
        enrolledProgram: profileForm.enrolledProgram,
        contactNumber: profileForm.contactNumber,
      });
      setFeedback({
        type: "success",
        message: `Updated information for ${editingUser.username || editingUser.email}.`,
      });
      setEditingUser(null);
      await loadUsersFromApi();
    } catch (error) {
      setFeedback({ type: "error", message: error.message || "Could not update user." });
    } finally {
      setIsSaving(false);
    }
  }

  if (currentUser?.role !== "admin") {
    return (
      <main className="home-page">
        <SiteHeader />
        <section className="home-content">
          <div className="posts-empty-state">
            <h2>Admin Access Required</h2>
            <p>Only administrators can manage user accounts and roles.</p>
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

  return (
    <main className="home-page">
      <SiteHeader
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder="Search users by username, email, or name..."
      />
      <section className="home-content">
        <div className="admin-header-row">
          <div className="saved-header admin-header-copy">
            <h1>Role &amp; User Management</h1>
            <p>
              Create user accounts, assign roles (Visitor, Contributor, Sub-admin, or Administrator),
              activate or deactivate accounts, and manage user information in MongoDB Atlas.
            </p>
          </div>
          <button type="button" className="admin-action-btn primary" onClick={openAddUserModal}>
            <PlusIcon />
            Add User
          </button>
        </div>

        {feedback.message && (
          <div
            className={`admin-feedback-banner ${feedback.type === "error" ? "error" : "success"}`}
            role="status"
          >
            <span>{feedback.message}</span>
            <button
              type="button"
              className="admin-feedback-close"
              aria-label="Dismiss message"
              onClick={() => setFeedback({ type: "", message: "" })}
            >
              ×
            </button>
          </div>
        )}

        <div className="notes-table-card">
          <div className="admin-table-header-row">
            <h2 className="admin-section-title admin-table-heading">Registered Users</h2>
            <div className="flex items-center gap-3">
              <select
                aria-label="Filter users by role"
                className="admin-role-select"
                value={roleFilter}
                onChange={(event) => setRoleFilter(event.target.value)}
              >
                <option value="all">All roles</option>
                {ROLES.map((item) => (
                  <option key={item} value={item}>
                    {ROLE_LABELS[item]}
                  </option>
                ))}
              </select>
              <span className="results-count">
                {users.length} user{users.length === 1 ? "" : "s"}
              </span>
            </div>
          </div>
          <table className="notes-table">
            <thead>
              <tr>
                <th scope="col">Username</th>
                <th scope="col">Email</th>
                <th scope="col">Name</th>
                <th scope="col">Role</th>
                <th scope="col">Status</th>
                <th scope="col">Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} className="notes-table-empty">
                    Loading users...
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={6} className="notes-table-empty">
                    No matching users found.
                  </td>
                </tr>
              ) : (
                users.map((entry) => {
                  const isSelf = String(currentUser._id) === String(entry._id);
                  const isConfirming = confirmRemoveId === entry._id;
                  return (
                    <tr key={entry._id}>
                      <td>{entry.username || "—"}</td>
                      <td className="admin-email-cell">{entry.email}</td>
                      <td>{entry.fullName || "—"}</td>
                      <td>
                        <select
                          aria-label={`Role for ${entry.username || entry.email}`}
                          className="admin-role-select"
                          value={entry.role}
                          onChange={(event) => handleRoleChange(entry, event.target.value)}
                        >
                          {ROLES.map((item) => (
                            <option key={item} value={item}>
                              {ROLE_LABELS[item]}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td>
                        <span className={`admin-status-badge ${entry.isActive ? "active" : "pending"}`}>
                          {entry.isActive ? "Active" : "Inactive"}
                        </span>
                      </td>
                      <td>
                        <div className="admin-mod-actions">
                          <button
                            type="button"
                            className="post-cancel-btn admin-remove-btn"
                            onClick={() => openProfileEditor(entry)}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="post-cancel-btn admin-remove-btn"
                            onClick={() => handleToggleStatus(entry)}
                          >
                            {entry.isActive ? "Deactivate" : "Activate"}
                          </button>
                          {isConfirming ? (
                            <>
                              <button
                                type="button"
                                className="admin-mod-btn delete"
                                onClick={() => handleRemove(entry)}
                              >
                                Confirm
                              </button>
                              <button
                                type="button"
                                className="post-cancel-btn admin-remove-btn"
                                onClick={() => setConfirmRemoveId(null)}
                              >
                                Cancel
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              className="post-cancel-btn admin-remove-btn"
                              disabled={isSelf}
                              title={isSelf ? "You cannot delete your own active admin account" : ""}
                              onClick={() => setConfirmRemoveId(entry._id)}
                            >
                              Delete
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {addUserOpen && (
        <div
          className="post-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="roles-add-user-title"
          onClick={(event) => {
            if (event.target === event.currentTarget) closeAddUserModal();
          }}
        >
          <div className="post-modal-card admin-modal-card">
            <div className="post-modal-header">
              <h2 id="roles-add-user-title" className="admin-modal-title">
                Add User
              </h2>
              <button
                type="button"
                className="post-modal-close"
                aria-label="Close modal"
                onClick={closeAddUserModal}
              >
                ×
              </button>
            </div>

            <form onSubmit={handleAddUser} noValidate>
              <div className="upload-field">
                <label className="upload-field-label" htmlFor="roles-user-username">
                  Username
                </label>
                <input
                  id="roles-user-username"
                  className="upload-field-input"
                  type="text"
                  value={username}
                  onChange={(event) => {
                    setUsername(event.target.value);
                    if (userFormError) setUserFormError("");
                  }}
                  placeholder="e.g. maya.sharma"
                />
              </div>

              <div className="upload-field">
                <label className="upload-field-label" htmlFor="roles-user-email">
                  Email <span className="upload-required">*</span>
                </label>
                <input
                  id="roles-user-email"
                  className="upload-field-input"
                  type="email"
                  value={email}
                  onChange={(event) => {
                    setEmail(event.target.value);
                    if (userFormError) setUserFormError("");
                  }}
                  placeholder="user@university.edu"
                  required
                />
              </div>

              <div className="upload-field">
                <label className="upload-field-label" htmlFor="roles-user-role">
                  Role <span className="upload-required">*</span>
                </label>
                <select
                  id="roles-user-role"
                  className="upload-field-input"
                  value={role}
                  onChange={(event) => setRole(event.target.value)}
                >
                  {ROLES.map((item) => (
                    <option key={item} value={item}>
                      {ROLE_LABELS[item]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="upload-field">
                <label className="upload-field-label" htmlFor="roles-user-name">
                  Full Name <span className="upload-required">*</span>
                </label>
                <input
                  id="roles-user-name"
                  className="upload-field-input"
                  type="text"
                  value={fullName}
                  onChange={(event) => {
                    setFullName(event.target.value);
                    if (userFormError) setUserFormError("");
                  }}
                  placeholder="e.g. Dr. Maya Sharma"
                  required
                />
              </div>

              <div className="upload-field">
                <label className="upload-field-label" htmlFor="roles-user-password">
                  Initial Password <span className="upload-required">*</span>
                </label>
                <div className="relative">
                  <input
                    id="roles-user-password"
                    className="upload-field-input"
                    style={{ paddingRight: "2.5rem" }}
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(event) => {
                      setPassword(event.target.value);
                      if (userFormError) setUserFormError("");
                    }}
                    placeholder="Minimum 8 characters"
                    minLength={8}
                    required
                  />
                  <PasswordToggleButton
                    visible={showPassword}
                    onToggle={() => setShowPassword((current) => !current)}
                    label="initial password"
                  />
                </div>
              </div>

              <div className="upload-field">
                <label className="upload-field-label" htmlFor="roles-add-profile-gender">
                  Gender
                </label>
                <select
                  id="roles-add-profile-gender"
                  className="upload-field-input"
                  value={profileForm.gender}
                  onChange={(event) =>
                    setProfileForm((current) => ({ ...current, gender: event.target.value }))
                  }
                >
                  <option value="">Not set</option>
                  <option value="Female">Female</option>
                  <option value="Male">Male</option>
                  <option value="Non-binary">Non-binary</option>
                  <option value="Other">Other</option>
                  <option value="Prefer not to say">Prefer not to say</option>
                </select>
              </div>

              <div className="upload-field">
                <label className="upload-field-label" htmlFor="roles-add-profile-batch">
                  Batch
                </label>
                <input
                  id="roles-add-profile-batch"
                  className="upload-field-input"
                  type="text"
                  value={profileForm.batch}
                  onChange={(event) =>
                    setProfileForm((current) => ({ ...current, batch: event.target.value }))
                  }
                  placeholder="e.g. 2024-2028"
                />
              </div>

              <div className="upload-field">
                <label className="upload-field-label" htmlFor="roles-add-profile-program">
                  Enrolled Program
                </label>
                <select
                  id="roles-add-profile-program"
                  className="upload-field-input"
                  value={profileForm.enrolledProgram}
                  onChange={(event) =>
                    setProfileForm((current) => ({
                      ...current,
                      enrolledProgram: event.target.value,
                    }))
                  }
                >
                  <option value="">Select enrolled program</option>
                  {PROFILE_PROGRAM_OPTIONS.map((program) => (
                    <option key={program} value={program}>
                      {program}
                    </option>
                  ))}
                </select>
              </div>

              <div className="upload-field">
                <label className="upload-field-label" htmlFor="roles-add-profile-contact">
                  Contact Number
                </label>
                <input
                  id="roles-add-profile-contact"
                  className="upload-field-input"
                  type="tel"
                  value={profileForm.contactNumber}
                  onChange={(event) =>
                    setProfileForm((current) => ({
                      ...current,
                      contactNumber: event.target.value,
                    }))
                  }
                  placeholder="Enter contact number"
                />
              </div>

              {userFormError && (
                <p className="upload-error" role="alert">
                  {userFormError}
                </p>
              )}

              <div className="post-composer-actions">
                <button type="button" className="post-cancel-btn" onClick={closeAddUserModal}>
                  Cancel
                </button>
                <button type="submit" className="post-publish-btn" disabled={isSaving}>
                  {isSaving ? "Adding..." : "Add User"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {editingUser && (
        <div
          className="post-modal-backdrop"
          role="presentation"
          onClick={() => setEditingUser(null)}
        >
          <div
            className="post-modal-card admin-modal-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="roles-profile-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="post-modal-header">
              <h2 id="roles-profile-title" className="admin-modal-title">
                Edit User Information
              </h2>
              <button
                type="button"
                className="post-modal-close"
                aria-label="Close modal"
                onClick={() => setEditingUser(null)}
              >
                ×
              </button>
            </div>
            <form onSubmit={handleProfileSave}>
              <div className="upload-field">
                <label className="upload-field-label" htmlFor="roles-edit-name">
                  Full Name
                </label>
                <input
                  id="roles-edit-name"
                  className="upload-field-input"
                  type="text"
                  value={profileForm.fullName}
                  onChange={(event) =>
                    setProfileForm((current) => ({ ...current, fullName: event.target.value }))
                  }
                  required
                />
              </div>
              <div className="upload-field">
                <label className="upload-field-label" htmlFor="roles-edit-username">
                  Username
                </label>
                <input
                  id="roles-edit-username"
                  className="upload-field-input"
                  type="text"
                  value={profileForm.username}
                  onChange={(event) =>
                    setProfileForm((current) => ({ ...current, username: event.target.value }))
                  }
                  required
                />
              </div>
              <div className="upload-field">
                <label className="upload-field-label" htmlFor="roles-edit-email">
                  Email
                </label>
                <input
                  id="roles-edit-email"
                  className="upload-field-input"
                  type="email"
                  value={profileForm.email}
                  onChange={(event) =>
                    setProfileForm((current) => ({ ...current, email: event.target.value }))
                  }
                  required
                />
              </div>
              <div className="upload-field">
                <label className="upload-field-label" htmlFor="roles-profile-gender">
                  Gender
                </label>
                <select
                  id="roles-profile-gender"
                  className="upload-field-input"
                  value={profileForm.gender}
                  onChange={(event) =>
                    setProfileForm((current) => ({ ...current, gender: event.target.value }))
                  }
                >
                  <option value="">Not set</option>
                  <option value="Female">Female</option>
                  <option value="Male">Male</option>
                  <option value="Non-binary">Non-binary</option>
                  <option value="Other">Other</option>
                  <option value="Prefer not to say">Prefer not to say</option>
                </select>
              </div>
              <div className="upload-field">
                <label className="upload-field-label" htmlFor="roles-profile-batch">
                  Batch
                </label>
                <input
                  id="roles-profile-batch"
                  className="upload-field-input"
                  type="text"
                  value={profileForm.batch}
                  onChange={(event) =>
                    setProfileForm((current) => ({ ...current, batch: event.target.value }))
                  }
                />
              </div>
              <div className="upload-field">
                <label className="upload-field-label" htmlFor="roles-profile-program">
                  Enrolled Program
                </label>
                <select
                  id="roles-profile-program"
                  className="upload-field-input"
                  value={profileForm.enrolledProgram}
                  onChange={(event) =>
                    setProfileForm((current) => ({
                      ...current,
                      enrolledProgram: event.target.value,
                    }))
                  }
                >
                  <option value="">Select enrolled program</option>
                  {profileForm.enrolledProgram &&
                    !PROFILE_PROGRAM_OPTIONS.includes(profileForm.enrolledProgram) && (
                      <option value={profileForm.enrolledProgram}>
                        {profileForm.enrolledProgram}
                      </option>
                    )}
                  {PROFILE_PROGRAM_OPTIONS.map((program) => (
                    <option key={program} value={program}>
                      {program}
                    </option>
                  ))}
                </select>
              </div>
              <div className="upload-field">
                <label className="upload-field-label" htmlFor="roles-profile-contact">
                  Contact Number
                </label>
                <input
                  id="roles-profile-contact"
                  className="upload-field-input"
                  type="tel"
                  value={profileForm.contactNumber}
                  onChange={(event) =>
                    setProfileForm((current) => ({
                      ...current,
                      contactNumber: event.target.value,
                    }))
                  }
                />
              </div>
              <div className="post-composer-actions">
                <button
                  type="button"
                  className="post-cancel-btn"
                  onClick={() => setEditingUser(null)}
                >
                  Cancel
                </button>
                <button type="submit" className="post-publish-btn" disabled={isSaving}>
                  {isSaving ? "Saving..." : "Save Information"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}
