"use client";

import React, { useEffect, useState } from "react";

interface ResetAllModalProps {
  open: boolean;
  totalStudents: number;
  totalCourses: number;
  onClose: () => void;
  onConfirmReset: () => Promise<void>;
}

export function ResetAllModal({
  open,
  totalStudents,
  totalCourses,
  onClose,
  onConfirmReset
}: ResetAllModalProps) {
  const [typed, setTyped] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setTyped("");
      setSubmitting(false);
    }
  }, [open]);

  if (!open) return null;

  const canDelete = typed.trim() === "DELETE ALL" && !submitting;

  async function handleReset() {
    if (!canDelete) return;
    setSubmitting(true);
    try {
      await onConfirmReset();
    } finally {
      setSubmitting(false);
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
      <div className="reset-dialog">
        <div className="modal-header">
          <h2>Reset Computer Center Data</h2>
          <button className="icon-btn" type="button" aria-label="Close" onClick={onClose}>
            &times;
          </button>
        </div>
        <div className="reset-body">
          <div className="reset-warning">
            <strong>This action cannot be undone.</strong>
            <p>
              This will permanently delete {totalStudents} student(s), {totalCourses} course(s), and
              all monthly payment records.
            </p>
          </div>
          <label className="field">
            <span>
              To confirm, type <code>DELETE ALL</code> in the box below
            </span>
            <input
              type="text"
              autoComplete="off"
              placeholder="DELETE ALL"
              value={typed}
              onChange={e => setTyped(e.target.value)}
              autoFocus
            />
          </label>
          <button
            type="button"
            className="btn-danger-full"
            disabled={!canDelete}
            onClick={handleReset}
          >
            {submitting ? "Deleting..." : "Delete all entries"}
          </button>
        </div>
      </div>
    </div>
  );
}
