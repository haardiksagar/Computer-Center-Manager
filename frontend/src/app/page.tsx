"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  createCourse,
  createStudent,
  deleteCourse,
  deleteStudent,
  fetchStudents,
  renameCourse,
  resetAllData,
  toggleStudentPayment,
  updateEnrollmentStatus,
  updateStudent,
  uploadStudentPhoto
} from "@/lib/api";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { ResetAllModal } from "@/components/ResetAllModal";
import { StudentModal } from "@/components/StudentModal";
import type { DashboardSummary, Student, StudentPayload } from "@/types/student";

interface ConfirmState {
  open: boolean;
  title: string;
  subtitle: string;
  confirmText: string;
  confirmTone: "danger" | "paid";
  onConfirm: () => Promise<void>;
}

const EMPTY_SUMMARY: DashboardSummary = {
  month: new Date().toISOString().slice(0, 7),
  total_students: 0,
  enrolled_count: 0,
  completed_count: 0,
  paid_count: 0,
  unpaid_count: 0,
  courses: []
};

export default function DashboardPage() {
  const [month, setMonth] = useState<string>(() => new Date().toISOString().slice(0, 7));
  const [search, setSearch] = useState("");
  const [courseFilter, setCourseFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [enrollmentFilter, setEnrollmentFilter] = useState<"" | "ENROLLED" | "COMPLETED">("");
  const [students, setStudents] = useState<Student[]>([]);
  const [summary, setSummary] = useState<DashboardSummary>(EMPTY_SUMMARY);
  const [loading, setLoading] = useState(true);

  const [courseLookup, setCourseLookup] = useState("");
  const [addingCourse, setAddingCourse] = useState(false);
  const [newCourseName, setNewCourseName] = useState("");
  const [editingCourse, setEditingCourse] = useState<string | null>(null);
  const [editingCourseName, setEditingCourseName] = useState("");

  const [studentModalOpen, setStudentModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [resetModalOpen, setResetModalOpen] = useState(false);

  const [confirmState, setConfirmState] = useState<ConfirmState>({
    open: false,
    title: "",
    subtitle: "",
    confirmText: "Delete",
    confirmTone: "danger",
    onConfirm: async () => {}
  });

  const [toast, setToast] = useState("");
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 2600);
  }, []);

  const loadData = useCallback(async () => {
    try {
      const data = await fetchStudents({
        month,
        search: search.trim(),
        course: courseFilter,
        status: statusFilter,
        enrollmentStatus: enrollmentFilter
      });
      setStudents(data.students || []);
      setSummary(data.summary || EMPTY_SUMMARY);
    } catch {
      showToast("Unable to connect to backend API.");
    } finally {
      setLoading(false);
    }
  }, [month, search, courseFilter, statusFilter, enrollmentFilter, showToast]);

  useEffect(() => {
    const t = setTimeout(() => {
      loadData();
    }, 150);
    return () => clearTimeout(t);
  }, [loadData]);

  const courses = summary.courses || [];

  const lookupBadgeText = (() => {
    if (!courseLookup) {
      return `${summary.total_students} total across ${courses.length} course(s)`;
    }
    const match = courses.find(c => c.course.toLowerCase() === courseLookup.toLowerCase());
    const count = match ? match.total : 0;
    return `${count} ${count === 1 ? "student" : "students"} enrolled in ${courseLookup}`;
  })();

  async function handleSaveStudent(
    payload: StudentPayload,
    photoFile: File | null,
    existingId?: number
  ) {
    let savedId = existingId;
    if (existingId) {
      await updateStudent(existingId, payload);
    } else {
      const created = await createStudent(payload);
      savedId = created.id;
    }

    if (photoFile && savedId) {
      try {
        await uploadStudentPhoto(savedId, photoFile);
      } catch (err) {
        showToast(err instanceof Error ? err.message : "Student saved, but photo upload failed");
        await loadData();
        return;
      }
    }

    showToast(existingId ? "Student updated" : "Student added");
    await loadData();
  }

  function askTogglePayment(st: Student) {
    const nextPaid = !st.paid;
    setConfirmState({
      open: true,
      title: st.paid
        ? `Are you sure "${st.name}" has not paid?`
        : `Are you sure "${st.name}" has paid?`,
      subtitle: st.paid
        ? `This will mark ${month} as Unpaid.`
        : `This will mark ${month} as Paid.`,
      confirmText: st.paid ? "Yes, Not Paid" : "Yes, Paid",
      confirmTone: st.paid ? "danger" : "paid",
      onConfirm: async () => {
        setConfirmState(prev => ({ ...prev, open: false }));
        try {
          await toggleStudentPayment(st.id, month, nextPaid);
          showToast(nextPaid ? `Marked as Paid for ${month}` : `Marked as Unpaid for ${month}`);
          await loadData();
        } catch (err) {
          showToast(err instanceof Error ? err.message : "Failed to update payment");
        }
      }
    });
  }

  function askToggleEnrollmentStatus(st: Student) {
    const isCompleted = st.enrollment_status === "COMPLETED";
    const nextStatus = isCompleted ? "ENROLLED" : "COMPLETED";
    setConfirmState({
      open: true,
      title: isCompleted
        ? `Mark "${st.name}" as Currently Enrolled?`
        : `Mark "${st.name}" as Completed Course?`,
      subtitle: isCompleted
        ? "This will move the student back to Currently Enrolled."
        : "This will mark the student as having completed the course.",
      confirmText: isCompleted ? "Yes, Enrolled" : "Yes, Completed",
      confirmTone: "paid",
      onConfirm: async () => {
        setConfirmState(prev => ({ ...prev, open: false }));
        try {
          await updateEnrollmentStatus(st.id, nextStatus);
          showToast(
            nextStatus === "COMPLETED"
              ? `Marked "${st.name}" as Completed`
              : `Marked "${st.name}" as Enrolled`
          );
          await loadData();
        } catch (err) {
          showToast(err instanceof Error ? err.message : "Failed to update enrollment status");
        }
      }
    });
  }

  function askDeleteStudent(st: Student) {
    setConfirmState({
      open: true,
      title: `Are you sure you want to delete "${st.name}"?`,
      subtitle: "This will also remove their payment history and cannot be undone.",
      confirmText: "Delete",
      confirmTone: "danger",
      onConfirm: async () => {
        setConfirmState(prev => ({ ...prev, open: false }));
        try {
          await deleteStudent(st.id);
          showToast("Student deleted");
          await loadData();
        } catch (err) {
          showToast(err instanceof Error ? err.message : "Failed to delete student");
        }
      }
    });
  }

  function askRemoveCourse(courseName: string) {
    setConfirmState({
      open: true,
      title: `Are you sure you want to delete "${courseName}"?`,
      subtitle: "This action cannot be undone.",
      confirmText: "Delete",
      confirmTone: "danger",
      onConfirm: async () => {
        setConfirmState(prev => ({ ...prev, open: false }));
        try {
          await deleteCourse(courseName);
          if (courseFilter.toLowerCase() === courseName.toLowerCase()) {
            setCourseFilter("");
          }
          if (courseLookup.toLowerCase() === courseName.toLowerCase()) {
            setCourseLookup("");
          }
          showToast(`Course "${courseName}" removed`);
          await loadData();
        } catch (err) {
          showToast(err instanceof Error ? err.message : "Could not remove course");
        }
      }
    });
  }

  async function handleAddCourse(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = newCourseName.trim();
    if (!trimmed) return;
    try {
      const created = await createCourse(trimmed);
      setAddingCourse(false);
      setNewCourseName("");
      setCourseLookup(created.name);
      showToast(`Course "${created.name}" added`);
      await loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not add course");
    }
  }

  async function handleRenameCourse(e: React.FormEvent, oldName: string) {
    e.preventDefault();
    e.stopPropagation();
    const trimmed = editingCourseName.trim();
    if (!trimmed || trimmed === oldName) {
      setEditingCourse(null);
      return;
    }
    try {
      const renamed = await renameCourse(oldName, trimmed);
      if (courseFilter.toLowerCase() === oldName.toLowerCase()) {
        setCourseFilter(renamed.name);
      }
      if (courseLookup.toLowerCase() === oldName.toLowerCase()) {
        setCourseLookup(renamed.name);
      }
      setEditingCourse(null);
      setEditingCourseName("");
      showToast(`Course renamed to "${renamed.name}"`);
      await loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not rename course");
    }
  }

  function handleExportCsv() {
    if (students.length === 0) {
      showToast("No students to export");
      return;
    }
    const headers = [
      "Student ID",
      "Name",
      "Father's Name",
      "Mother's Name",
      "DOB",
      "Phone",
      "Address",
      "Course",
      "Status",
      "Monthly Fee",
      "Joined Date",
      "Course End Date",
      `Paid (${month})`
    ];
    const rows = students.map(s => [
      s.student_code || "",
      s.name,
      s.father_name || "",
      s.mother_name || "",
      s.dob || "",
      s.phone,
      s.address || "",
      s.course,
      s.enrollment_status === "COMPLETED" ? "Completed" : "Enrolled",
      Number(s.monthly_fee || 0).toFixed(2),
      s.joined_date || "",
      s.course_end_date || "",
      s.paid ? "Paid" : "Unpaid"
    ]);
    const csv = [headers, ...rows]
      .map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(","))
      .join("\r\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `students-${month}.csv`;
    link.click();
    URL.revokeObjectURL(link.href);
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div>
          <h1>Computer Center Manager</h1>
          <p className="subtitle">
            Student records, course enrollment counts &amp; monthly fee tracking
          </p>
        </div>
        <div className="topbar-actions">
          <label className="month-picker">
            <span>Billing Month</span>
            <input
              type="month"
              value={month}
              onChange={e => setMonth(e.target.value || new Date().toISOString().slice(0, 7))}
            />
          </label>
          <button className="btn btn-secondary" type="button" onClick={handleExportCsv}>
            Export CSV
          </button>
          <button
            className="btn btn-primary"
            type="button"
            onClick={() => {
              setEditingStudent(null);
              setStudentModalOpen(true);
            }}
          >
            + Add Student
          </button>
        </div>
      </header>

      {/* Summary KPIs */}
      <section className="kpi-grid">
        <div className="kpi-card">
          <span className="kpi-label">Total Students</span>
          <strong className="kpi-value">{summary.total_students}</strong>
        </div>
        <div className="kpi-card kpi-paid">
          <span className="kpi-label">Paid This Month</span>
          <strong className="kpi-value">{summary.paid_count}</strong>
        </div>
        <div className="kpi-card kpi-unpaid">
          <span className="kpi-label">Unpaid This Month</span>
          <strong className="kpi-value">{summary.unpaid_count}</strong>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Active Courses</span>
          <strong className="kpi-value">{courses.length}</strong>
        </div>
      </section>

      {/* Course Enrollment Breakdown */}
      <section className="panel">
        <div className="panel-header">
          <div>
            <h2>Course Enrollment</h2>
            <p className="panel-hint">
              Click a course card to filter students, or check enrollment for a specific course
            </p>
          </div>
          <div className="course-lookup">
            <select
              aria-label="Check course enrollment"
              value={addingCourse ? "__add_new__" : courseLookup}
              onChange={e => {
                if (e.target.value === "__add_new__") {
                  setAddingCourse(true);
                  setNewCourseName("");
                } else {
                  setAddingCourse(false);
                  setCourseLookup(e.target.value);
                }
              }}
            >
              <option value="">Check specific course...</option>
              {courses.map(c => (
                <option key={c.course} value={c.course}>
                  {c.course}
                </option>
              ))}
              <option value="__add_new__">+ Add new course...</option>
            </select>

            {!addingCourse ? (
              <button
                className="btn btn-secondary btn-sm-h"
                type="button"
                onClick={() => {
                  setAddingCourse(true);
                  setNewCourseName("");
                }}
              >
                + Add Course
              </button>
            ) : (
              <form className="add-course-inline" onSubmit={handleAddCourse}>
                <input
                  type="text"
                  maxLength={120}
                  placeholder="New course name..."
                  required
                  value={newCourseName}
                  onChange={e => setNewCourseName(e.target.value)}
                  autoFocus
                />
                <button className="btn btn-primary btn-sm-h" type="submit">
                  Save
                </button>
                <button
                  className="btn btn-ghost btn-sm-h"
                  type="button"
                  onClick={() => {
                    setAddingCourse(false);
                    setNewCourseName("");
                  }}
                >
                  Cancel
                </button>
              </form>
            )}

            <span className="lookup-badge">{lookupBadgeText}</span>
          </div>
        </div>

        <div className="course-grid">
          {courses.length === 0 ? (
            <div className="empty-inline">
              No courses yet. Add a course or student to see course counts.
            </div>
          ) : (
            courses.map(c => {
              const isActive = courseFilter.toLowerCase() === c.course.toLowerCase();
              const isEditing = editingCourse === c.course;
              return (
                <div
                  key={c.course}
                  className={`course-card ${isActive ? "active" : ""}`}
                  role="button"
                  tabIndex={0}
                  onClick={() => {
                    if (!isEditing) setCourseFilter(isActive ? "" : c.course);
                  }}
                  onKeyDown={e => {
                    if (!isEditing && (e.key === "Enter" || e.key === " ")) {
                      e.preventDefault();
                      setCourseFilter(isActive ? "" : c.course);
                    }
                  }}
                >
                  {isEditing ? (
                    <form
                      className="course-rename-form"
                      onSubmit={e => handleRenameCourse(e, c.course)}
                      onClick={e => e.stopPropagation()}
                    >
                      <input
                        type="text"
                        maxLength={120}
                        required
                        value={editingCourseName}
                        onChange={e => setEditingCourseName(e.target.value)}
                        onKeyDown={e => {
                          if (e.key === "Escape") {
                            e.stopPropagation();
                            setEditingCourse(null);
                          }
                        }}
                        autoFocus
                      />
                      <div className="course-rename-actions">
                        <button type="submit" className="btn-sm">
                          Save
                        </button>
                        <button
                          type="button"
                          className="btn-sm"
                          onClick={e => {
                            e.stopPropagation();
                            setEditingCourse(null);
                          }}
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  ) : (
                    <div className="course-card-top">
                      <span className="course-name" title={c.course}>
                        {c.course}
                      </span>
                      <div className="course-card-actions">
                        <span className="course-count">
                          {c.total} {c.total === 1 ? "student" : "students"}
                        </span>
                        <button
                          type="button"
                          className="course-edit-btn"
                          title="Rename course"
                          aria-label={`Rename ${c.course}`}
                          onClick={e => {
                            e.stopPropagation();
                            setEditingCourse(c.course);
                            setEditingCourseName(c.course);
                          }}
                        >
                          &#9998;
                        </button>
                        <button
                          type="button"
                          className="course-remove-btn"
                          title="Remove course"
                          aria-label={`Remove ${c.course}`}
                          onClick={e => {
                            e.stopPropagation();
                            askRemoveCourse(c.course);
                          }}
                        >
                          &times;
                        </button>
                      </div>
                    </div>
                  )}
                  <div className="course-sub">
                    <span className="paid-dot">Paid: {c.paid_count}</span>
                    <span className="unpaid-dot">Unpaid: {c.unpaid_count}</span>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* Students Table & Filters */}
      <section className="panel">
        <div className="enrollment-tabs" role="tablist" aria-label="Filter by enrollment status">
          <button
            type="button"
            role="tab"
            aria-selected={enrollmentFilter === ""}
            className={`enrollment-tab ${enrollmentFilter === "" ? "active" : ""}`}
            onClick={() => setEnrollmentFilter("")}
          >
            All <span className="enrollment-tab-count">{summary.total_enrollments ?? summary.total_students}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={enrollmentFilter === "ENROLLED"}
            className={`enrollment-tab ${enrollmentFilter === "ENROLLED" ? "active" : ""}`}
            onClick={() => setEnrollmentFilter("ENROLLED")}
          >
            Currently Enrolled{" "}
            <span className="enrollment-tab-count">{summary.enrolled_count ?? 0}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={enrollmentFilter === "COMPLETED"}
            className={`enrollment-tab ${enrollmentFilter === "COMPLETED" ? "active" : ""}`}
            onClick={() => setEnrollmentFilter("COMPLETED")}
          >
            Completed <span className="enrollment-tab-count">{summary.completed_count ?? 0}</span>
          </button>
        </div>

        <div className="toolbar">
          <div className="search-box">
            <input
              type="search"
              placeholder="Search by name, phone, address, or course..."
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
          <div className="filters">
            <select
              aria-label="Filter by course"
              value={courseFilter}
              onChange={e => setCourseFilter(e.target.value)}
            >
              <option value="">All Courses</option>
              {courses.map(c => (
                <option key={c.course} value={c.course}>
                  {c.course} ({c.total})
                </option>
              ))}
            </select>
            <select
              aria-label="Filter by payment status"
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value)}
            >
              <option value="">All Payments</option>
              <option value="paid">Paid</option>
              <option value="unpaid">Unpaid</option>
            </select>
            <button
              className="btn btn-ghost"
              type="button"
              onClick={() => {
                setSearch("");
                setCourseFilter("");
                setStatusFilter("");
                setEnrollmentFilter("");
              }}
            >
              Clear Filters
            </button>
            <button
              className="btn btn-danger-outline"
              type="button"
              onClick={() => setResetModalOpen(true)}
            >
              Reset All
            </button>
          </div>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Phone Number</th>
                <th>Address</th>
                <th>Course</th>
                <th>Status</th>
                <th>Monthly Fee</th>
                <th>Payment ({month})</th>
                <th className="actions-col">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8} className="empty-row">
                    Loading students...
                  </td>
                </tr>
              ) : students.length === 0 ? (
                <tr>
                  <td colSpan={8} className="empty-row">
                    No matching students found.
                  </td>
                </tr>
              ) : (
                students.map(st => (
                  <tr key={st.id}>
                    <td className="name-cell">
                      <div className="name-row">
                        <span className="student-name">{st.name}</span>
                        <a
                          className="view-profile-link"
                          href={`/profile?id=${st.id}`}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          View Profile &rarr;
                        </a>
                      </div>
                      <div className="student-meta">Joined: {st.joined_date || "-"}</div>
                      {st.course_end_date ? (
                        <div className="student-meta">Ends: {st.course_end_date}</div>
                      ) : null}
                    </td>
                    <td>{st.phone}</td>
                    <td>{st.address || "-"}</td>
                    <td>
                      <span className="course-pill">{st.course}</span>
                    </td>
                    <td>
                      <button
                        type="button"
                        className={`status-toggle ${
                          st.enrollment_status === "COMPLETED" ? "completed" : "enrolled"
                        }`}
                        title="Click to toggle enrollment status"
                        onClick={() => askToggleEnrollmentStatus(st)}
                      >
                        {st.enrollment_status === "COMPLETED" ? "Completed" : "Enrolled"}
                      </button>
                    </td>
                    <td>{Number(st.monthly_fee || 0).toFixed(2)}</td>
                    <td>
                      <button
                        type="button"
                        className={`pay-toggle ${st.paid ? "paid" : "unpaid"}`}
                        onClick={() => askTogglePayment(st)}
                      >
                        {st.paid ? "Paid" : "Unpaid"}
                      </button>
                    </td>
                    <td className="actions-col">
                      <div className="row-actions">
                        <button
                          type="button"
                          className="btn-sm"
                          onClick={() => {
                            setEditingStudent(st);
                            setStudentModalOpen(true);
                          }}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="btn-sm danger"
                          onClick={() => askDeleteStudent(st)}
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <StudentModal
        open={studentModalOpen}
        editingStudent={editingStudent}
        billingMonth={month}
        courses={courses}
        onClose={() => setStudentModalOpen(false)}
        onSave={handleSaveStudent}
      />

      <ConfirmDialog
        open={confirmState.open}
        title={confirmState.title}
        subtitle={confirmState.subtitle}
        confirmText={confirmState.confirmText}
        confirmTone={confirmState.confirmTone}
        onConfirm={confirmState.onConfirm}
        onCancel={() => setConfirmState(prev => ({ ...prev, open: false }))}
      />

      <ResetAllModal
        open={resetModalOpen}
        totalStudents={summary.total_students}
        totalCourses={courses.length}
        onClose={() => setResetModalOpen(false)}
        onConfirmReset={async () => {
          await resetAllData();
          setResetModalOpen(false);
          setSearch("");
          setCourseFilter("");
          setStatusFilter("");
          setEnrollmentFilter("");
          setCourseLookup("");
          showToast("All entries deleted");
          await loadData();
        }}
      />

      {toast ? <div className="toast">{toast}</div> : null}
    </div>
  );
}
