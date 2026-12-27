import type { StudentPayload, StudentProfile, StudentsResponse } from "@/types/student";

const getApiBase = (): string => {
  if (typeof window !== "undefined" && window.location.port === "3000") {
    return "http://localhost:9090";
  }
  return "";
};

export function assetUrl(path: string | null | undefined): string {
  if (!path) return "";
  if (path.startsWith("http")) return path;
  return `${getApiBase()}${path}`;
}

async function parseJsonOrThrow<T>(res: Response, fallbackMsg: string): Promise<T> {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || fallbackMsg);
  }
  return data as T;
}

export async function fetchStudents(params: {
  month: string;
  search: string;
  course: string;
  status: string;
  enrollmentStatus: string;
}): Promise<StudentsResponse> {
  const qs = new URLSearchParams({
    month: params.month,
    search: params.search,
    course: params.course,
    status: params.status,
    enrollmentStatus: params.enrollmentStatus
  });
  const res = await fetch(`${getApiBase()}/api/students?${qs.toString()}`);
  return parseJsonOrThrow<StudentsResponse>(res, "Failed to load students");
}

export async function fetchStudentProfile(id: string): Promise<StudentProfile> {
  const res = await fetch(`${getApiBase()}/api/students/${encodeURIComponent(id)}`);
  return parseJsonOrThrow<StudentProfile>(res, "Student not found");
}

export async function createStudent(payload: StudentPayload): Promise<{ id: number }> {
  const res = await fetch(`${getApiBase()}/api/students`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
  return parseJsonOrThrow<{ id: number }>(res, "Could not save student");
}

export async function updateStudent(id: number, payload: StudentPayload): Promise<void> {
  const res = await fetch(`${getApiBase()}/api/students/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
  await parseJsonOrThrow(res, "Could not update student");
}

export async function deleteStudent(id: number): Promise<void> {
  const res = await fetch(`${getApiBase()}/api/students/${id}`, { method: "DELETE" });
  await parseJsonOrThrow(res, "Failed to delete student");
}

export async function uploadStudentPhoto(id: number | string, file: File): Promise<{ photo_url: string }> {
  const fd = new FormData();
  fd.append("file", file);
  const res = await fetch(`${getApiBase()}/api/students/${encodeURIComponent(String(id))}/photo`, {
    method: "POST",
    body: fd
  });
  return parseJsonOrThrow<{ photo_url: string }>(res, "Photo upload failed");
}

export async function toggleStudentPayment(
  id: number | string,
  month: string,
  paid: boolean
): Promise<void> {
  const res = await fetch(`${getApiBase()}/api/students/${encodeURIComponent(String(id))}/payment`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ month, paid })
  });
  await parseJsonOrThrow(res, "Failed to update payment");
}

export async function updateEnrollmentStatus(
  id: number | string,
  enrollmentStatus: "ENROLLED" | "COMPLETED"
): Promise<void> {
  const res = await fetch(`${getApiBase()}/api/students/${encodeURIComponent(String(id))}/status`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ enrollment_status: enrollmentStatus })
  });
  await parseJsonOrThrow(res, "Failed to update enrollment status");
}

export async function createCourse(name: string): Promise<{ id: number; name: string }> {
  const res = await fetch(`${getApiBase()}/api/courses`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name })
  });
  return parseJsonOrThrow<{ id: number; name: string }>(res, "Could not add course");
}

export async function renameCourse(
  oldName: string,
  newName: string
): Promise<{ old_name: string; name: string }> {
  const res = await fetch(`${getApiBase()}/api/courses`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ old_name: oldName, new_name: newName })
  });
  return parseJsonOrThrow<{ old_name: string; name: string }>(res, "Could not rename course");
}

export async function deleteCourse(name: string): Promise<void> {
  const res = await fetch(`${getApiBase()}/api/courses?name=${encodeURIComponent(name)}`, {
    method: "DELETE"
  });
  await parseJsonOrThrow(res, "Could not remove course");
}

export async function resetAllData(): Promise<void> {
  const res = await fetch(`${getApiBase()}/api/reset`, { method: "DELETE" });
  await parseJsonOrThrow(res, "Failed to reset data");
}
