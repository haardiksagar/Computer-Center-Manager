"use client";

import React, { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  assetUrl,
  fetchStudentProfile,
  toggleStudentPayment,
  updateEnrollmentStatus,
  uploadStudentPhoto
} from "@/lib/api";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import type { CourseEnrollmentProfile, EnrollmentStatus, MonthPayment, StudentProfile } from "@/types/student";

function formatMonthLabel(ym: string): string {
  const [y, m] = ym.split("-");
  const date = new Date(Number(y), Number(m) - 1, 1);
  return `${date.toLocaleString("en-US", { month: "long", year: "numeric" })} (${ym})`;
}

function ProfileContent() {
  const searchParams = useSearchParams();
  const studentId = searchParams.get("id");

  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [confirmState, setConfirmState] = useState<{
    open: boolean;
    title: string;
    subtitle: string;
    confirmText: string;
    confirmTone: "danger" | "paid";
    onConfirm: () => Promise<void>;
  }>({
    open: false,
    title: "",
    subtitle: "",
    confirmText: "Confirm",
    confirmTone: "paid",
    onConfirm: async () => {}
  });

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 2600);
  }, []);

  const loadProfile = useCallback(async () => {
    if (!studentId) {
      setError("No student ID provided.");
      return;
    }
    try {
      const data = await fetchStudentProfile(studentId);
      setProfile(data);
      setError("");
      document.title = `${data.name} — Student Profile`;
    } catch {
      setError("Student not found.");
    }
  }, [studentId]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  function triggerPrint(modeClass: string | null) {
    document.body.classList.remove("print-profile-only", "print-payments-only");
    if (modeClass) {
      document.body.classList.add(modeClass);
    }
    window.print();
    setTimeout(() => {
      document.body.classList.remove("print-profile-only", "print-payments-only");
    }, 500);
  }

  function askToggleEnrollmentStatus(
    targetId: number | string,
    currentStatus: EnrollmentStatus,
    courseName?: string
  ) {
    if (!profile) return;
    const isCompleted = currentStatus === "COMPLETED";
    const nextStatus = isCompleted ? "ENROLLED" : "COMPLETED";
    const courseLabel = courseName ? ` (${courseName})` : "";
    setConfirmState({
      open: true,
      title: isCompleted
        ? `Mark "${profile.name}"${courseLabel} as Currently Enrolled?`
        : `Mark "${profile.name}"${courseLabel} as Completed Course?`,
      subtitle: isCompleted
        ? "This will mark the enrollment as currently enrolled."
        : "This will mark the enrollment as having completed the course.",
      confirmText: isCompleted ? "Yes, Enrolled" : "Yes, Completed",
      confirmTone: "paid",
      onConfirm: async () => {
        setConfirmState(prev => ({ ...prev, open: false }));
        try {
          await updateEnrollmentStatus(targetId, nextStatus);
          showToast(
            nextStatus === "COMPLETED"
              ? "Marked as Completed Course"
              : "Marked as Currently Enrolled"
          );
          await loadProfile();
        } catch (err) {
          showToast(err instanceof Error ? err.message : "Failed to update enrollment status");
        }
      }
    });
  }

  function askToggleMonth(targetId: number | string, row: MonthPayment, courseName?: string) {
    if (!profile) return;
    const nextPaid = !row.paid;
    const courseLabel = courseName ? ` for ${courseName}` : "";
    setConfirmState({
      open: true,
      title: row.paid
        ? `Are you sure "${profile.name}" has not paid${courseLabel}?`
        : `Are you sure "${profile.name}" has paid${courseLabel}?`,
      subtitle: row.paid
        ? `This will mark ${row.month} as Unpaid.`
        : `This will mark ${row.month} as Paid.`,
      confirmText: row.paid ? "Yes, Not Paid" : "Yes, Paid",
      confirmTone: row.paid ? "danger" : "paid",
      onConfirm: async () => {
        setConfirmState(prev => ({ ...prev, open: false }));
        try {
          await toggleStudentPayment(targetId, row.month, nextPaid);
          showToast(nextPaid ? `Marked ${row.month} as Paid` : `Marked ${row.month} as Unpaid`);
          await loadProfile();
        } catch (err) {
          showToast(err instanceof Error ? err.message : "Failed to update payment");
        }
      }
    });
  }

  async function handlePhotoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !studentId) return;
    try {
      await uploadStudentPhoto(studentId, file);
      showToast("Profile photo updated");
      await loadProfile();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Photo upload failed");
    }
  }

  const initials = (profile?.name || "?")
    .split(/\s+/)
    .slice(0, 2)
    .map(w => w[0]?.toUpperCase() || "")
    .join("");

  const enrollments: CourseEnrollmentProfile[] = profile
    ? profile.enrollments && profile.enrollments.length > 0
      ? profile.enrollments
      : [
          {
            id: profile.id,
            student_code: profile.student_code,
            course: profile.course,
            monthly_fee: profile.monthly_fee,
            joined_date: profile.joined_date,
            course_end_date: profile.course_end_date ?? null,
            enrollment_status: profile.enrollment_status,
            months: profile.months || []
          }
        ]
    : [];

  return (
    <div className="app-shell">
      <header className="topbar">
        <div>
          <a href="/" className="back-link no-print">
            &larr; Back to Dashboard
          </a>
          <h1>{profile ? `${profile.name}'s Profile` : "Student Profile"}</h1>
        </div>
        {profile ? (
          <div className="topbar-actions no-print">
            <button
              className="btn btn-secondary"
              type="button"
              onClick={() => triggerPrint("print-profile-only")}
            >
              Print Profile
            </button>
            <button
              className="btn btn-secondary"
              type="button"
              onClick={() => triggerPrint("print-payments-only")}
            >
              Print Payment History
            </button>
            <button
              className="btn btn-primary"
              type="button"
              onClick={() => triggerPrint(null)}
            >
              Print Full Sheet
            </button>
          </div>
        ) : null}
      </header>

      {error ? <div className="panel empty-row">{error}</div> : null}

      {profile ? (
        <>
          <section className="panel profile-card" id="profileCard">
            <div className="profile-header">
              <div className="profile-avatar-wrap">
                {profile.photo_url ? (
                  <img
                    src={assetUrl(profile.photo_url)}
                    className="profile-avatar"
                    alt={`${profile.name} photo`}
                  />
                ) : (
                  <div className="profile-avatar-placeholder">{initials || "?"}</div>
                )}
                <label className="upload-photo-btn no-print">
                  Change Photo
                  <input type="file" accept="image/*" hidden onChange={handlePhotoUpload} />
                </label>
              </div>

              <div className="profile-info">
                <div className="profile-name-row">
                  <h2>{profile.name}</h2>
                  {profile.student_code ? (
                    <span className="student-code-badge" title="Student ID">
                      {profile.student_code}
                    </span>
                  ) : null}
                  {enrollments.map(enr => (
                    <span key={enr.id} className="course-pill">
                      {enr.course}
                    </span>
                  ))}
                  <span
                    className={`status-pill ${
                      profile.enrollment_status === "COMPLETED" ? "completed" : "enrolled"
                    }`}
                  >
                    {profile.enrollment_status === "COMPLETED"
                      ? "Completed Course"
                      : "Currently Enrolled"}
                  </span>
                  {studentId ? (
                    <button
                      type="button"
                      className="btn-sm no-print"
                      onClick={() =>
                        askToggleEnrollmentStatus(studentId, profile.enrollment_status)
                      }
                    >
                      {profile.enrollment_status === "COMPLETED"
                        ? "Mark Enrolled"
                        : "Mark Completed"}
                    </button>
                  ) : null}
                </div>
                <div className="profile-details-grid">
                  <div className="detail-item">
                    <span className="detail-label">Student ID</span>
                    <strong>{profile.student_code || `#${profile.id}`}</strong>
                  </div>
                  <div className="detail-item">
                    <span className="detail-label">Father&apos;s Name</span>
                    <strong>{profile.father_name || "Not provided"}</strong>
                  </div>
                  <div className="detail-item">
                    <span className="detail-label">Mother&apos;s Name</span>
                    <strong>{profile.mother_name || "Not provided"}</strong>
                  </div>
                  <div className="detail-item">
                    <span className="detail-label">Date of Birth (DOB)</span>
                    <strong>{profile.dob || "Not set"}</strong>
                  </div>
                  <div className="detail-item">
                    <span className="detail-label">Phone Number</span>
                    <strong>{profile.phone || "-"}</strong>
                  </div>
                  <div className="detail-item">
                    <span className="detail-label">Monthly Fee</span>
                    <strong>{Number(profile.monthly_fee || 0).toFixed(2)}</strong>
                  </div>
                  <div className="detail-item">
                    <span className="detail-label">Joined Date</span>
                    <strong>{profile.joined_date || "-"}</strong>
                  </div>
                  <div className="detail-item">
                    <span className="detail-label">Course End Date</span>
                    <strong>{profile.course_end_date || "Ongoing"}</strong>
                  </div>
                  <div className="detail-item detail-full">
                    <span className="detail-label">Address</span>
                    <strong>{profile.address || "Not provided"}</strong>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {enrollments.map(enr => {
            const enrMonths = enr.months || [];
            const enrPaidCount = enrMonths.filter(m => m.paid).length;
            const enrCompleted = enr.enrollment_status === "COMPLETED";
            return (
              <section key={enr.id} className="panel payments-panel">
                <div className="panel-header">
                  <div>
                    <div className="profile-name-row" style={{ marginBottom: 6 }}>
                      <h2 style={{ fontSize: "1.15rem" }}>
                        Monthly Payment History — {enr.course}
                      </h2>
                      <span
                        className={`status-pill ${enrCompleted ? "completed" : "enrolled"}`}
                      >
                        {enrCompleted ? "Completed" : "Enrolled"}
                      </span>
                      <button
                        type="button"
                        className="btn-sm no-print"
                        onClick={() =>
                          askToggleEnrollmentStatus(enr.id, enr.enrollment_status, enr.course)
                        }
                      >
                        {enrCompleted ? "Mark Enrolled" : "Mark Completed"}
                      </button>
                    </div>
                    <p className="panel-hint">
                      Joined: {enr.joined_date || "-"}
                      {enr.course_end_date ? ` • Course End Date: ${enr.course_end_date}` : ""}
                      {` • Monthly Fee: ${Number(enr.monthly_fee || 0).toFixed(2)}`}
                    </p>
                  </div>
                  <div className="profile-pay-stats">
                    <span className="lookup-badge">
                      {enrPaidCount} / {enrMonths.length} months paid
                    </span>
                  </div>
                </div>

                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Month</th>
                        <th>Status</th>
                        <th>Paid At</th>
                      </tr>
                    </thead>
                    <tbody>
                      {enrMonths.map(m => (
                        <tr key={m.month}>
                          <td>
                            <strong>{formatMonthLabel(m.month)}</strong>
                          </td>
                          <td>
                            <button
                              type="button"
                              className={`pay-toggle ${m.paid ? "paid" : "unpaid"}`}
                              onClick={() => askToggleMonth(enr.id, m, enr.course)}
                            >
                              {m.paid ? "Paid" : "Unpaid"}
                            </button>
                          </td>
                          <td>{m.paid_at || "-"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            );
          })}
        </>
      ) : null}

      <ConfirmDialog
        open={confirmState.open}
        title={confirmState.title}
        subtitle={confirmState.subtitle}
        confirmText={confirmState.confirmText}
        confirmTone={confirmState.confirmTone}
        onConfirm={confirmState.onConfirm}
        onCancel={() => setConfirmState(prev => ({ ...prev, open: false }))}
      />

      {toast ? <div className="toast">{toast}</div> : null}
    </div>
  );
}

export default function ProfilePage() {
  return (
    <Suspense fallback={<div className="app-shell">Loading profile...</div>}>
      <ProfileContent />
    </Suspense>
  );
}
