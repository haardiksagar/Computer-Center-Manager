package com.computercenter.service;

import com.computercenter.exception.ApiException;
import com.computercenter.model.Course;
import com.computercenter.model.Payment;
import com.computercenter.model.Student;
import com.computercenter.repository.PaymentRepository;
import com.computercenter.repository.StudentRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.YearMonth;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.*;

@Service
public class StudentService {

    private static final DateTimeFormatter DT_FMT = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm");

    private final StudentRepository studentRepo;
    private final PaymentRepository paymentRepo;
    private final CourseService courseService;
    private final PhotoStorageService photoStorageService;

    public StudentService(
            StudentRepository studentRepo,
            PaymentRepository paymentRepo,
            CourseService courseService,
            PhotoStorageService photoStorageService
    ) {
        this.studentRepo = studentRepo;
        this.paymentRepo = paymentRepo;
        this.courseService = courseService;
        this.photoStorageService = photoStorageService;
    }

    @Transactional
    public Map<String, Object> listStudents(
            String month,
            String search,
            String course,
            String status,
            String enrollmentStatus
    ) {
        YearMonth targetYm;
        try {
            targetYm = parseMonthOrCurrent(month);
        } catch (DateTimeParseException ex) {
            targetYm = YearMonth.now();
        }
        String targetMonth = targetYm.toString();

        List<Student> allStudents = studentRepo.findAllByOrderByIdDesc();
        List<Payment> monthPayments = paymentRepo.findByMonth(targetMonth);

        Map<Integer, Payment> paymentByStudent = new HashMap<>();
        for (Payment p : monthPayments) {
            paymentByStudent.put(p.getStudentId(), p);
        }

        String q = search == null ? "" : search.trim().toLowerCase();
        String courseFilter = course == null ? "" : course.trim();
        String statusFilter = status == null ? "" : status.trim().toLowerCase();
        String enrollmentFilter = enrollmentStatus == null ? "" : enrollmentStatus.trim().toUpperCase();

        Set<String> uniquePersons = new HashSet<>();
        int totalEnrollments = 0;
        int enrolledCount = 0;
        int completedCount = 0;
        int paidCount = 0;
        int unpaidCount = 0;

        Map<String, Map<String, Object>> courseMap = new LinkedHashMap<>();
        for (Course c : courseService.findAllOrdered()) {
            String cKey = c.getName().trim().toLowerCase();
            Map<String, Object> cStats = new LinkedHashMap<>();
            cStats.put("course", c.getName().trim());
            cStats.put("total", 0);
            cStats.put("enrolled_count", 0);
            cStats.put("completed_count", 0);
            cStats.put("paid_count", 0);
            cStats.put("unpaid_count", 0);
            courseMap.put(cKey, cStats);
        }

        List<Map<String, Object>> filteredStudents = new ArrayList<>();

        for (Student s : allStudents) {
            if (s.getJoinedDate() != null && YearMonth.from(s.getJoinedDate()).isAfter(targetYm)) {
                continue;
            }
            String studentCode = ensureCodes(s);
            syncCourseExpiration(s);
            String personCode = s.getPersonCode();
            String fatherName = s.getFatherName() == null ? "" : s.getFatherName();
            String motherName = s.getMotherName() == null ? "" : s.getMotherName();
            String studentEnrollmentStatus = normalizeEnrollmentStatus(s.getEnrollmentStatus());
            boolean isEnrolled = "ENROLLED".equals(studentEnrollmentStatus);

            uniquePersons.add(personCode != null && !personCode.isBlank() ? personCode : studentCode);
            totalEnrollments++;
            if (isEnrolled) {
                enrolledCount++;
            } else {
                completedCount++;
            }

            Payment p = paymentByStudent.get(s.getId());
            boolean isPaid = p != null && p.isPaid();
            if (isEnrolled) {
                if (isPaid) paidCount++; else unpaidCount++;
            }

            String cKey = s.getCourse().trim().toLowerCase();
            Map<String, Object> cStats = courseMap.computeIfAbsent(cKey, k -> {
                Map<String, Object> m = new LinkedHashMap<>();
                m.put("course", s.getCourse().trim());
                m.put("total", 0);
                m.put("enrolled_count", 0);
                m.put("completed_count", 0);
                m.put("paid_count", 0);
                m.put("unpaid_count", 0);
                return m;
            });
            cStats.put("total", (Integer) cStats.get("total") + 1);
            if (isEnrolled) {
                cStats.put("enrolled_count", (Integer) cStats.get("enrolled_count") + 1);
                if (isPaid) {
                    cStats.put("paid_count", (Integer) cStats.get("paid_count") + 1);
                } else {
                    cStats.put("unpaid_count", (Integer) cStats.get("unpaid_count") + 1);
                }
            } else {
                cStats.put("completed_count", (Integer) cStats.get("completed_count") + 1);
            }

            if (!enrollmentFilter.isEmpty() && !"ALL".equals(enrollmentFilter)
                    && !studentEnrollmentStatus.equals(enrollmentFilter)) {
                continue;
            }
            if (!q.isEmpty()) {
                boolean matches = s.getName().toLowerCase().contains(q)
                        || fatherName.toLowerCase().contains(q)
                        || motherName.toLowerCase().contains(q)
                        || studentCode.toLowerCase().contains(q)
                        || (personCode != null && personCode.toLowerCase().contains(q))
                        || s.getPhone().toLowerCase().contains(q)
                        || s.getAddress().toLowerCase().contains(q)
                        || s.getCourse().toLowerCase().contains(q);
                if (!matches) continue;
            }
            if (!courseFilter.isEmpty() && !s.getCourse().trim().equalsIgnoreCase(courseFilter)) {
                continue;
            }
            if ("paid".equals(statusFilter) && !isPaid) continue;
            if ("unpaid".equals(statusFilter) && isPaid) continue;

            Map<String, Object> row = new LinkedHashMap<>();
            row.put("id", s.getId());
            row.put("student_code", studentCode);
            row.put("person_code", personCode);
            row.put("name", s.getName());
            row.put("father_name", fatherName);
            row.put("mother_name", motherName);
            row.put("age", s.getAge());
            row.put("dob", s.getDob() != null ? s.getDob().toString() : null);
            row.put("phone", s.getPhone());
            row.put("address", s.getAddress());
            row.put("course", s.getCourse());
            row.put("enrollment_status", studentEnrollmentStatus);
            row.put("monthly_fee", s.getMonthlyFee());
            row.put("joined_date", s.getJoinedDate() != null ? s.getJoinedDate().toString() : "");
            row.put("course_end_date", s.getCourseEndDate() != null ? s.getCourseEndDate().toString() : null);
            row.put("photo_url", s.getPhotoUrl());
            row.put("paid", isPaid);
            row.put("paid_at", (isPaid && p.getPaidAt() != null) ? p.getPaidAt().format(DT_FMT) : null);
            filteredStudents.add(row);
        }

        List<Map<String, Object>> courseList = new ArrayList<>(courseMap.values());
        courseList.sort((a, b) -> Integer.compare((Integer) b.get("total"), (Integer) a.get("total")));

        Map<String, Object> summary = new LinkedHashMap<>();
        summary.put("month", targetMonth);
        summary.put("total_students", uniquePersons.size());
        summary.put("total_enrollments", totalEnrollments);
        summary.put("enrolled_count", enrolledCount);
        summary.put("completed_count", completedCount);
        summary.put("paid_count", paidCount);
        summary.put("unpaid_count", unpaidCount);
        summary.put("courses", courseList);

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("students", filteredStudents);
        result.put("summary", summary);
        return result;
    }

    @Transactional
    public Map<String, Object> getStudentProfile(Integer id) {
        Student s = studentRepo.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Student not found"));

        String studentCode = ensureCodes(s);
        syncCourseExpiration(s);
        String fatherName = s.getFatherName() == null ? "" : s.getFatherName();
        String motherName = s.getMotherName() == null ? "" : s.getMotherName();
        String studentEnrollmentStatus = normalizeEnrollmentStatus(s.getEnrollmentStatus());

        List<Student> siblings = studentRepo.findByPersonCodeOrderByIdAsc(s.getPersonCode());
        if (siblings.isEmpty()) {
            siblings = List.of(s);
        }

        List<Map<String, Object>> enrollments = new ArrayList<>();
        List<Map<String, Object>> primaryMonths = Collections.emptyList();

        for (Student enr : siblings) {
            String enrCode = ensureCodes(enr);
            syncCourseExpiration(enr);
            String enrStatus = normalizeEnrollmentStatus(enr.getEnrollmentStatus());
            List<Map<String, Object>> enrMonths = buildEnrollmentMonths(enr, enrStatus);
            if (enr.getId().equals(s.getId())) {
                primaryMonths = enrMonths;
            }
            Map<String, Object> enrMap = new LinkedHashMap<>();
            enrMap.put("id", enr.getId());
            enrMap.put("student_code", enrCode);
            enrMap.put("course", enr.getCourse());
            enrMap.put("monthly_fee", enr.getMonthlyFee());
            enrMap.put("joined_date", enr.getJoinedDate() != null ? enr.getJoinedDate().toString() : "");
            enrMap.put("course_end_date", enr.getCourseEndDate() != null ? enr.getCourseEndDate().toString() : null);
            enrMap.put("enrollment_status", enrStatus);
            enrMap.put("months", enrMonths);
            enrollments.add(enrMap);
        }

        Map<String, Object> profile = new LinkedHashMap<>();
        profile.put("id", s.getId());
        profile.put("student_code", studentCode);
        profile.put("person_code", s.getPersonCode());
        profile.put("name", s.getName());
        profile.put("father_name", fatherName);
        profile.put("mother_name", motherName);
        profile.put("age", s.getAge());
        profile.put("dob", s.getDob() != null ? s.getDob().toString() : null);
        profile.put("phone", s.getPhone());
        profile.put("address", s.getAddress());
        profile.put("course", s.getCourse());
        profile.put("enrollment_status", studentEnrollmentStatus);
        profile.put("monthly_fee", s.getMonthlyFee());
        profile.put("joined_date", s.getJoinedDate() != null ? s.getJoinedDate().toString() : "");
        profile.put("course_end_date", s.getCourseEndDate() != null ? s.getCourseEndDate().toString() : null);
        profile.put("photo_url", s.getPhotoUrl());
        profile.put("months", primaryMonths);
        profile.put("enrollments", enrollments);
        return profile;
    }

    private List<Map<String, Object>> buildEnrollmentMonths(Student enr, String enrStatus) {
        List<Payment> payments = paymentRepo.findByStudentIdOrderByMonthDesc(enr.getId());
        Map<String, Payment> paymentByMonth = new HashMap<>();
        YearMonth nowYm = YearMonth.now();
        YearMonth maxMonth = nowYm;
        if ("COMPLETED".equals(enrStatus) && enr.getCourseEndDate() != null) {
            YearMonth endYm = YearMonth.from(enr.getCourseEndDate());
            if (endYm.isBefore(nowYm)) {
                maxMonth = endYm;
            }
        }
        for (Payment p : payments) {
            paymentByMonth.put(p.getMonth(), p);
            if (p.isPaid()) {
                try {
                    YearMonth ym = YearMonth.parse(p.getMonth());
                    if (ym.isAfter(maxMonth)) maxMonth = ym;
                } catch (DateTimeParseException ignored) {
                }
            }
        }

        YearMonth startMonth = enr.getJoinedDate() != null ? YearMonth.from(enr.getJoinedDate()) : nowYm;
        if (startMonth.isAfter(maxMonth)) {
            maxMonth = startMonth;
        }

        List<Map<String, Object>> monthRows = new ArrayList<>();
        YearMonth cursor = maxMonth;
        while (!cursor.isBefore(startMonth)) {
            String mStr = cursor.toString();
            Payment p = paymentByMonth.get(mStr);
            boolean isPaid = p != null && p.isPaid();
            Map<String, Object> mRow = new LinkedHashMap<>();
            mRow.put("month", mStr);
            mRow.put("paid", isPaid);
            mRow.put("paid_at", (isPaid && p.getPaidAt() != null) ? p.getPaidAt().format(DT_FMT) : null);
            monthRows.add(mRow);
            cursor = cursor.minusMonths(1);
        }
        return monthRows;
    }

    @Transactional
    public Map<String, Object> createStudent(Map<String, Object> body) {
        String name = str(body.get("name"));
        String fatherName = str(body.get("father_name"));
        String motherName = str(body.get("mother_name"));
        String phone = str(body.get("phone"));
        String address = str(body.get("address"));
        List<String> courses = parseCourses(body);

        if (name.isEmpty() || phone.isEmpty() || courses.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Name, phone number, and course are required.");
        }

        BigDecimal fee;
        Integer age;
        LocalDate dob;
        LocalDate joinedDate;
        LocalDate courseEndDate;
        YearMonth paymentYm;
        String enrollmentStatus = parseEnrollmentStatus(body.get("enrollment_status"), "ENROLLED");
        try {
            fee = parseFee(body.get("monthly_fee"));
            age = parseAge(body.get("age"));
            dob = parseDob(body.get("dob"));
            String joined = str(body.get("joined_date"));
            joinedDate = joined.isEmpty() ? LocalDate.now() : LocalDate.parse(joined);
            courseEndDate = parseCourseEndDate(body.get("course_end_date"));
            paymentYm = parseMonthOrCurrent(str(body.get("month")));
        } catch (IllegalArgumentException | DateTimeParseException ex) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid age, dob, fee, date, or month format.");
        }

        if (courseEndDate != null && courseEndDate.isBefore(joinedDate)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Course end date cannot be before joined date.");
        }

        boolean paid = Boolean.TRUE.equals(body.get("paid"));
        if (paid && YearMonth.from(joinedDate).isAfter(paymentYm)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Payment month cannot be before joined date.");
        }

        List<Integer> createdIds = new ArrayList<>();
        String sharedPersonCode = null;

        for (String canonicalCourse : courses) {
            Student s = new Student();
            s.setName(name);
            s.setFatherName(fatherName);
            s.setMotherName(motherName);
            s.setAge(age);
            s.setDob(dob);
            s.setPhone(phone);
            s.setAddress(address);
            s.setCourse(canonicalCourse);
            s.setEnrollmentStatus(enrollmentStatus);
            s.setMonthlyFee(fee);
            s.setJoinedDate(joinedDate);
            s.setCourseEndDate(courseEndDate);

            Student saved = studentRepo.save(s);
            String studentCode = String.format("CC-%04d", saved.getId());
            saved.setStudentCode(studentCode);
            if (sharedPersonCode == null) {
                sharedPersonCode = studentCode;
            }
            saved.setPersonCode(sharedPersonCode);
            studentRepo.save(saved);
            syncCourseExpiration(saved);

            createdIds.add(saved.getId());

            if (paid) {
                Payment p = new Payment();
                p.setStudentId(saved.getId());
                p.setMonth(paymentYm.toString());
                p.setPaid(true);
                p.setPaidAt(LocalDateTime.now());
                paymentRepo.save(p);
            }
        }

        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("id", createdIds.get(0));
        resp.put("ids", createdIds);
        resp.put("person_code", sharedPersonCode);
        resp.put("message", "Student added");
        return resp;
    }

    @Transactional
    public void updateStudent(Integer id, Map<String, Object> body) {
        Student s = studentRepo.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Student not found"));

        String name = str(body.get("name"));
        String fatherName = str(body.get("father_name"));
        String motherName = str(body.get("mother_name"));
        String phone = str(body.get("phone"));
        String address = str(body.get("address"));
        boolean hasCoursesList = body.get("courses") instanceof Collection<?>;
        List<String> courses = parseCourses(body);

        if (name.isEmpty() || phone.isEmpty() || courses.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Name, phone number, and course are required.");
        }

        BigDecimal fee;
        Integer age;
        LocalDate dob;
        LocalDate joinedDate = null;
        LocalDate courseEndDate;
        String rawStatus = str(body.get("enrollment_status"));
        String enrollmentStatus = parseEnrollmentStatus(
                body.get("enrollment_status"),
                normalizeEnrollmentStatus(s.getEnrollmentStatus())
        );
        try {
            fee = parseFee(body.get("monthly_fee"));
            age = parseAge(body.get("age"));
            dob = parseDob(body.get("dob"));
            String joined = str(body.get("joined_date"));
            if (!joined.isEmpty()) {
                joinedDate = LocalDate.parse(joined);
            }
            courseEndDate = parseCourseEndDate(body.get("course_end_date"));
        } catch (IllegalArgumentException | DateTimeParseException ex) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid age, dob, fee, or date format.");
        }

        LocalDate effectiveJoinedDate = joinedDate != null ? joinedDate : s.getJoinedDate();
        if (courseEndDate != null && effectiveJoinedDate != null && courseEndDate.isBefore(effectiveJoinedDate)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Course end date cannot be before joined date.");
        }

        if (courseEndDate != null && courseEndDate.isAfter(LocalDate.now())
                && !"COMPLETED".equalsIgnoreCase(rawStatus)) {
            enrollmentStatus = "ENROLLED";
        }

        s.setName(name);
        s.setFatherName(fatherName);
        s.setAge(age);
        s.setDob(dob);
        s.setPhone(phone);
        s.setAddress(address);
        s.setCourse(courses.get(0));
        s.setEnrollmentStatus(enrollmentStatus);
        s.setMonthlyFee(fee);
        if (joinedDate != null) {
            s.setJoinedDate(joinedDate);
        }
        s.setCourseEndDate(courseEndDate);
        ensureCodes(s);
        studentRepo.save(s);
        syncCourseExpiration(s);

        List<Student> siblings = studentRepo.findByPersonCodeOrderByIdAsc(s.getPersonCode());
        for (Student sib : siblings) {
            if (!sib.getId().equals(s.getId())) {
                sib.setName(name);
                sib.setFatherName(fatherName);
                sib.setMotherName(motherName);
                sib.setAge(age);
                sib.setDob(dob);
                sib.setPhone(phone);
                sib.setAddress(address);
                studentRepo.save(sib);
            }
        }

        if (hasCoursesList && courses.size() > 1) {
            Set<String> existingCourses = new HashSet<>();
            for (Student sib : siblings) {
                existingCourses.add(sib.getCourse().trim().toLowerCase());
            }
            existingCourses.add(s.getCourse().trim().toLowerCase());

            for (int i = 1; i < courses.size(); i++) {
                String c = courses.get(i);
                if (!existingCourses.contains(c.trim().toLowerCase())) {
                    Student extra = new Student();
                    extra.setName(name);
                    extra.setFatherName(fatherName);
                    extra.setMotherName(motherName);
                    extra.setAge(age);
                    extra.setDob(dob);
                    extra.setPhone(phone);
                    extra.setAddress(address);
                    extra.setCourse(c);
                    extra.setEnrollmentStatus(enrollmentStatus);
                    extra.setMonthlyFee(fee);
                    extra.setJoinedDate(effectiveJoinedDate != null ? effectiveJoinedDate : LocalDate.now());
                    extra.setCourseEndDate(courseEndDate);
                    extra.setPhotoUrl(s.getPhotoUrl());
                    extra.setPersonCode(s.getPersonCode());
                    Student savedExtra = studentRepo.save(extra);
                    ensureCodes(savedExtra);
                    syncCourseExpiration(savedExtra);
                    existingCourses.add(c.trim().toLowerCase());
                }
            }
        }
    }

    @Transactional
    public Map<String, Object> updateEnrollmentStatus(Integer id, String status) {
        Student s = studentRepo.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Student not found"));

        String trimmed = status == null ? "" : status.trim().toUpperCase();
        if (!"ENROLLED".equals(trimmed) && !"COMPLETED".equals(trimmed)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Enrollment status must be ENROLLED or COMPLETED.");
        }

        if ("ENROLLED".equals(trimmed) && s.getCourseEndDate() != null
                && !LocalDate.now().isBefore(s.getCourseEndDate())) {
            s.setCourseEndDate(null);
        }

        s.setEnrollmentStatus(trimmed);
        studentRepo.save(s);

        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("id", s.getId());
        resp.put("enrollment_status", trimmed);
        return resp;
    }

    @Transactional
    public Map<String, Object> updatePayment(Integer id, Map<String, Object> body) {
        Student st = studentRepo.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Student not found"));

        YearMonth targetYm;
        try {
            targetYm = parseMonthOrCurrent(str(body.get("month")));
        } catch (DateTimeParseException ex) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid month format. Expected YYYY-MM.");
        }

        if (st.getJoinedDate() != null && YearMonth.from(st.getJoinedDate()).isAfter(targetYm)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Cannot record payment before the student's joined month.");
        }

        String month = targetYm.toString();
        boolean paid = Boolean.TRUE.equals(body.get("paid"));

        Payment p = paymentRepo.findByStudentIdAndMonth(id, month).orElseGet(Payment::new);
        p.setStudentId(id);
        p.setMonth(month);
        p.setPaid(paid);
        p.setPaidAt(paid ? LocalDateTime.now() : null);
        paymentRepo.save(p);

        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("student_id", id);
        resp.put("month", month);
        resp.put("paid", paid);
        return resp;
    }

    @Transactional
    public void deleteStudent(Integer id) {
        Student st = studentRepo.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Student not found"));
        String oldPhoto = st.getPhotoUrl();
        String personCode = st.getPersonCode();
        paymentRepo.deleteByStudentId(id);
        studentRepo.deleteById(id);
        if (oldPhoto != null && !oldPhoto.isBlank()) {
            boolean stillReferenced = false;
            if (personCode != null && !personCode.isBlank()) {
                List<Student> remaining = studentRepo.findByPersonCodeOrderByIdAsc(personCode);
                stillReferenced = remaining.stream().anyMatch(r -> oldPhoto.equals(r.getPhotoUrl()));
            }
            if (!stillReferenced) {
                photoStorageService.deleteLocalPhoto(oldPhoto);
            }
        }
    }

    @Transactional
    public Map<String, Object> uploadPhoto(Integer id, MultipartFile file) {
        Student s = studentRepo.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Student not found"));

        ensureCodes(s);
        String oldPhoto = s.getPhotoUrl();
        String newUrl = photoStorageService.saveStudentPhoto(id, file);
        List<Student> siblings = studentRepo.findByPersonCodeOrderByIdAsc(s.getPersonCode());
        if (siblings.isEmpty()) {
            siblings = List.of(s);
        }
        for (Student sib : siblings) {
            sib.setPhotoUrl(newUrl);
            studentRepo.save(sib);
        }
        if (oldPhoto != null && !oldPhoto.equals(newUrl)) {
            photoStorageService.deleteLocalPhoto(oldPhoto);
        }

        return Collections.singletonMap("photo_url", newUrl);
    }

    @Transactional
    public void resetAllData() {
        List<Student> allStudents = studentRepo.findAll();
        paymentRepo.deleteAllInBatch();
        studentRepo.deleteAllInBatch();
        courseService.deleteAllCourses();
        for (Student s : allStudents) {
            photoStorageService.deleteLocalPhoto(s.getPhotoUrl());
        }
    }

    private YearMonth parseMonthOrCurrent(String month) {
        if (month == null || month.trim().isEmpty()) {
            return YearMonth.now();
        }
        return YearMonth.parse(month.trim());
    }

    private BigDecimal parseFee(Object feeObj) {
        if (feeObj == null || feeObj.toString().trim().isEmpty()) {
            return BigDecimal.ZERO;
        }
        BigDecimal fee = new BigDecimal(feeObj.toString().trim());
        if (fee.compareTo(BigDecimal.ZERO) < 0) {
            throw new IllegalArgumentException("Monthly fee cannot be negative.");
        }
        return fee;
    }

    private Integer parseAge(Object ageObj) {
        if (ageObj == null || ageObj.toString().trim().isEmpty()) {
            return null;
        }
        int age = Integer.parseInt(ageObj.toString().trim());
        if (age < 1 || age > 120) {
            throw new IllegalArgumentException("Age must be between 1 and 120.");
        }
        return age;
    }

    private String ensureCodes(Student s) {
        boolean dirty = false;
        String studentCode = s.getStudentCode();
        if (studentCode == null || studentCode.isBlank()) {
            studentCode = String.format("CC-%04d", s.getId());
            s.setStudentCode(studentCode);
            dirty = true;
        }
        if (s.getPersonCode() == null || s.getPersonCode().isBlank()) {
            s.setPersonCode(studentCode);
            dirty = true;
        }
        if (dirty) {
            studentRepo.save(s);
        }
        return studentCode;
    }

    private void syncCourseExpiration(Student s) {
        if (s.getCourseEndDate() != null
                && "ENROLLED".equals(normalizeEnrollmentStatus(s.getEnrollmentStatus()))
                && !LocalDate.now().isBefore(s.getCourseEndDate())) {
            s.setEnrollmentStatus("COMPLETED");
            studentRepo.save(s);
        }
    }

    private LocalDate parseCourseEndDate(Object endObj) {
        String raw = str(endObj);
        if (raw.isEmpty()) {
            return null;
        }
        return LocalDate.parse(raw);
    }

    private List<String> parseCourses(Map<String, Object> body) {
        Map<String, String> unique = new LinkedHashMap<>();
        Object coursesObj = body.get("courses");
        if (coursesObj instanceof Collection<?> col) {
            for (Object item : col) {
                String c = str(item);
                if (!c.isEmpty()) {
                    String canonical = courseService.resolveCanonicalCourse(c);
                    unique.putIfAbsent(canonical.toLowerCase(), canonical);
                }
            }
        }
        if (unique.isEmpty()) {
            String single = str(body.get("course"));
            if (!single.isEmpty()) {
                String canonical = courseService.resolveCanonicalCourse(single);
                unique.putIfAbsent(canonical.toLowerCase(), canonical);
            }
        }
        return new ArrayList<>(unique.values());
    }

    private LocalDate parseDob(Object dobObj) {
        String raw = str(dobObj);
        if (raw.isEmpty()) {
            return null;
        }
        LocalDate dob = LocalDate.parse(raw);
        if (dob.isAfter(LocalDate.now())) {
            throw new IllegalArgumentException("Date of birth cannot be in the future.");
        }
        return dob;
    }

    private String parseEnrollmentStatus(Object statusObj, String defaultValue) {
        String raw = str(statusObj);
        if (raw.isEmpty()) {
            return defaultValue;
        }
        String upper = raw.toUpperCase();
        if (!"ENROLLED".equals(upper) && !"COMPLETED".equals(upper)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Enrollment status must be ENROLLED or COMPLETED.");
        }
        return upper;
    }

    private String normalizeEnrollmentStatus(String status) {
        if (status == null || status.trim().isEmpty()) {
            return "ENROLLED";
        }
        String upper = status.trim().toUpperCase();
        return "COMPLETED".equals(upper) ? "COMPLETED" : "ENROLLED";
    }

    private String str(Object obj) {
        return obj == null ? "" : obj.toString().trim();
    }
}
