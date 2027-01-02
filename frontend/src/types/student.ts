export type EnrollmentStatus = "ENROLLED" | "COMPLETED";

export interface Student {
  id: number;
  student_code: string;
  person_code?: string;
  name: string;
  father_name: string;
  mother_name: string;
  dob: string | null;
  phone: string;
  address: string;
  course: string;
  monthly_fee: number;
  joined_date: string;
  course_end_date: string | null;
  enrollment_status: EnrollmentStatus;
  photo_url: string | null;
  paid: boolean;
  paid_at: string | null;
}

export interface CourseSummary {
  course: string;
  total: number;
  paid_count: number;
  unpaid_count: number;
  enrolled_count?: number;
  completed_count?: number;
}

export interface DashboardSummary {
  month: string;
  total_students: number;
  total_enrollments?: number;
  enrolled_count: number;
  completed_count: number;
  paid_count: number;
  unpaid_count: number;
  courses: CourseSummary[];
}

export interface StudentsResponse {
  students: Student[];
  summary: DashboardSummary;
}

export interface MonthPayment {
  month: string;
  paid: boolean;
  paid_at: string | null;
}

export interface CourseEnrollmentProfile {
  id: number;
  student_code: string;
  course: string;
  monthly_fee: number;
  joined_date: string;
  course_end_date: string | null;
  enrollment_status: EnrollmentStatus;
  months: MonthPayment[];
}

export interface StudentProfile {
  id: number;
  student_code: string;
  person_code?: string;
  name: string;
  father_name: string;
  mother_name: string;
  dob: string | null;
  phone: string;
  address: string;
  course: string;
  monthly_fee: number;
  joined_date: string;
  course_end_date: string | null;
  enrollment_status: EnrollmentStatus;
  photo_url: string | null;
  months: MonthPayment[];
  enrollments: CourseEnrollmentProfile[];
}

export interface StudentPayload {
  name: string;
  father_name: string;
  mother_name: string;
  dob: string | null;
  phone: string;
  address: string;
  course: string;
  courses?: string[];
  monthly_fee: number;
  joined_date: string;
  course_end_date: string | null;
  enrollment_status: EnrollmentStatus;
  month: string;
  paid: boolean;
}
