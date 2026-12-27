"use client";

import React from "react";

export interface ConfirmDialogProps {
  open: boolean;
  title: string;
  subtitle: string;
  confirmText: string;
  confirmTone?: "danger" | "paid";
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  subtitle,
  confirmText,
  confirmTone = "danger",
  onConfirm,
  onCancel
}: ConfirmDialogProps) {
  if (!open) return null;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      onClick={e => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <div className="confirm-dialog">
        <div className="confirm-body">
          <h3>{title}</h3>
          <p>{subtitle}</p>
        </div>
        <div className="confirm-actions">
          <button type="button" className="confirm-btn confirm-cancel" onClick={onCancel}>
            Cancel
          </button>
          <button
            type="button"
            className={`confirm-btn ${confirmTone === "paid" ? "confirm-paid" : "confirm-delete"}`}
            onClick={onConfirm}
          >
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  );
}
