"use client";

import React, { useEffect, useState } from "react";
import { assetUrl } from "@/lib/api";
import type { CourseSummary, EnrollmentStatus, Student, StudentPayload } from "@/types/student";

interface StudentModalProps {
  open: boolean;
  editingStudent: Student | null;
  billingMonth: string;
  courses: CourseSummary[];
  onClose: () => void;
  onSave: (payload: StudentPayload, photoFile: File | null, existingId?: number) => Promise<void>;
}

export function StudentModal({
  open,
  editingStudent,
  billingMonth,
  courses,
  onClose,
  onSave
}: StudentModalProps) {
  const [name, setName] = useState("");
  const [fatherName, setFatherName] = useState("");
  const [motherName, setMotherName] = useState("");
  const [dob, setDob] = useState("");
  const [phone, setPhone] = useState("");
  const [availableCourses, setAvailableCourses] = useState<string[]>([]);
  const [selectedCourses, setSelectedCourses] = useState<string[]>([]);
  const [newCourseInput, setNewCourseInput] = useState("");
  const [enrollmentStatus, setEnrollmentStatus] = useState<EnrollmentStatus>("ENROLLED");
  const [address, setAddress] = useState("");
  const [monthlyFee, setMonthlyFee] = useState("");
  const [joinedDate, setJoinedDate] = useState("");
  const [courseEndDate, setCourseEndDate] = useState("");
  const [paid, setPaid] = useState(false);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError("");
    setSaving(false);
    setPhotoFile(null);
    setNewCourseInput("");

    const baseCourses = courses.map(c => c.course);

    if (editingStudent) {
      setName(editingStudent.name);
      setFatherName(editingStudent.father_name || "");
      setMotherName(editingStudent.mother_name || "");
      setDob(editingStudent.dob || "");
      setPhone(editingStudent.phone);
      const currentCourse = editingStudent.course?.trim();
      const mergedCourses =
        currentCourse && !baseCourses.some(c => c.toLowerCase() === currentCourse.toLowerCase())
          ? [...baseCourses, currentCourse]
          : baseCourses;
      setAvailableCourses(mergedCourses);
      setSelectedCourses(currentCourse ? [currentCourse] : []);
      setEnrollmentStatus(editingStudent.enrollment_status || "ENROLLED");
      setAddress(editingStudent.address || "");
      setMonthlyFee(String(editingStudent.monthly_fee ?? 0));
      setJoinedDate(editingStudent.joined_date || new Date().toISOString().slice(0, 10));
      setCourseEndDate(editingStudent.course_end_date || "");
      setPaid(editingStudent.paid);
      setPreviewUrl(editingStudent.photo_url ? assetUrl(editingStudent.photo_url) : "");
    } else {
      setName("");
      setFatherName("");
      setMotherName("");
      setDob("");
      setPhone("");
      setAvailableCourses(baseCourses);
      setSelectedCourses([]);
      setEnrollmentStatus("ENROLLED");
      setAddress("");
      setMonthlyFee("");
      setJoinedDate(new Date().toISOString().slice(0, 10));
      setCourseEndDate("");
      setPaid(false);
      setPreviewUrl("");
    }
  }, [open, editingStudent, courses]);

  if (!open) return null;

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0] || null;
    setPhotoFile(file);
    if (file) {
      setPreviewUrl(URL.createObjectURL(file));
    }
  }

  function toggleCourseSelection(courseName: string) {
    setSelectedCourses(prev =>
      prev.includes(courseName)
        ? prev.filter(c => c !== courseName)
        : [...prev, courseName]
    );
  }

  function handleAddInlineCourse() {
    const trimmed = newCourseInput.trim();
    if (!trimmed) return;
    const existing = availableCourses.find(
      c => c.toLowerCase() === trimmed.toLowerCase()
    );
    const targetName = existing || trimmed;
    if (!existing) {
      setAvailableCourses(prev => [...prev, targetName]);
    }
    setSelectedCourses(prev =>
      prev.includes(targetName) ? prev : [...prev, targetName]
    );
    setNewCourseInput("");
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (selectedCourses.length === 0) {
      setError("Please select at least one course.");
      return;
    }
    setSaving(true);
    try {
      await onSave(
        {
          name: name.trim(),
          father_name: fatherName.trim(),
          mother_name: motherName.trim(),
          dob: dob || null,
          phone: phone.trim(),
          address: address.trim(),
          course: selectedCourses[0],
          courses: selectedCourses,
          monthly_fee: monthlyFee ? Number(monthlyFee) : 0,
          joined_date: joinedDate,
          course_end_date: courseEndDate || null,
          enrollment_status: enrollmentStatus,
          month: billingMonth,
          paid
        },
        photoFile,
        editingStudent?.id
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save student.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      onClick={e => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal">
        <div className="modal-header">
          <h2>{editingStudent ? "Edit Student" : "Add Student"}</h2>
          <button className="icon-btn" type="button" aria-label="Close" onClick={onClose}>
            &times;
          </button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="form-grid">
            <label className="field">
              <span>Full Name *</span>
              <input
                type="text"
                required
                maxLength={150}
                placeholder="e.g. Aarav Sharma"
                value={name}
                onChange={e => setName(e.target.value)}
                autoFocus
              />
            </label>

            <label className="field">
              <span>Date of Birth (DOB)</span>
              <input
                type="date"
                value={dob}
                onChange={e => setDob(e.target.value)}
              />
            </label>

            <label className="field">
              <span>Father&apos;s Name</span>
              <input
                type="text"
                maxLength={150}
                placeholder="e.g. Rajesh Sharma"
                value={fatherName}
                onChange={e => setFatherName(e.target.value)}
              />
            </label>

            <label className="field">
              <span>Mother&apos;s Name</span>
              <input
                type="text"
                maxLength={150}
                placeholder="e.g. Sunita Sharma"
                value={motherName}
                onChange={e => setMotherName(e.target.value)}
              />
            </label>

            <label className="field">
              <span>Phone Number *</span>
              <input
                type="tel"
                required
                maxLength={40}
                placeholder="e.g. 9876543210"
                value={phone}
                onChange={e => setPhone(e.target.value)}
              />
            </label>

            <div className="field field-full">
              <span>Courses * (select 1 or more)</span>
              <div className="course-checklist" role="group" aria-label="Select courses">
                {availableCourses.length === 0 ? (
                  <span className="field-hint">No courses yet. Add one below.</span>
                ) : (
                  availableCourses.map(cName => {
                    const checked = selectedCourses.includes(cName);
                    return (
                      <label
                        key={cName}
                        className={`course-check-pill ${checked ? "selected" : ""}`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleCourseSelection(cName)}
                        />
                        <span>{cName}</span>
                      </label>
                    );
                  })
                )}
              </div>
              <div className="course-add-inline">
                <input
                  type="text"
                  maxLength={120}
                  placeholder="New course name..."
                  value={newCourseInput}
                  onChange={e => setNewCourseInput(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleAddInlineCourse();
                    }
                  }}
                />
                <button
                  type="button"
                  className="btn btn-secondary btn-sm-h"
                  onClick={handleAddInlineCourse}
                >
                  + Add Course
                </button>
              </div>
            </div>

            <label className="field">
              <span>Enrollment Status</span>
              <select
                value={enrollmentStatus}
                onChange={e => setEnrollmentStatus(e.target.value as EnrollmentStatus)}
              >
                <option value="ENROLLED">Currently Enrolled</option>
                <option value="COMPLETED">Completed Course</option>
              </select>
            </label>

            <label className="field">
              <span>Monthly Fee</span>
              <input
                type="number"
                min={0}
                step="0.01"
                placeholder="e.g. 1500"
                value={monthlyFee}
                onChange={e => setMonthlyFee(e.target.value)}
              />
            </label>

            <label className="field field-full">
              <span>Address</span>
              <input
                type="text"
                maxLength={300}
                placeholder="e.g. 42 MG Road, Sector 4"
                value={address}
                onChange={e => setAddress(e.target.value)}
              />
            </label>

            <label className="field">
              <span>Joined Date</span>
              <input
                type="date"
                value={joinedDate}
                onChange={e => setJoinedDate(e.target.value)}
              />
            </label>

            <label className="field">
              <span>Course Expiration Date</span>
              <input
                type="date"
                value={courseEndDate}
                onChange={e => setCourseEndDate(e.target.value)}
              />
              <small className="field-hint">Auto-completes on this date</small>
            </label>

            <div className="field field-full">
              <span>Profile Photo</span>
              <div className="photo-upload-row">
                {previewUrl ? (
                  <img src={previewUrl} className="photo-preview" alt="Student preview" />
                ) : null}
                <input type="file" accept="image/*" onChange={handleFileChange} />
              </div>
            </div>

            {!editingStudent ? (
              <label className="checkbox-field">
                <input
                  type="checkbox"
                  checked={paid}
                  onChange={e => setPaid(e.target.checked)}
                />
                <span>Mark as paid for selected month ({billingMonth})</span>
              </label>
            ) : null}
          </div>

          {error ? <p className="form-error">{error}</p> : null}

          <div className="modal-footer">
            <button className="btn btn-ghost" type="button" onClick={onClose}>
              Cancel
            </button>
            <button className="btn btn-primary" type="submit" disabled={saving}>
              {saving ? "Saving..." : "Save Student"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
