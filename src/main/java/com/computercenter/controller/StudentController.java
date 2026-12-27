package com.computercenter.controller;

import com.computercenter.service.CourseService;
import com.computercenter.service.StudentService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.Collections;
import java.util.Map;

@RestController
@RequestMapping("/api")
public class StudentController {

    private final StudentService studentService;
    private final CourseService courseService;

    public StudentController(StudentService studentService, CourseService courseService) {
        this.studentService = studentService;
        this.courseService = courseService;
    }

    @GetMapping("/students")
    public Map<String, Object> listStudents(
            @RequestParam(required = false) String month,
            @RequestParam(required = false, defaultValue = "") String search,
            @RequestParam(required = false, defaultValue = "") String course,
            @RequestParam(required = false, defaultValue = "") String status,
            @RequestParam(required = false, defaultValue = "") String enrollmentStatus
    ) {
        return studentService.listStudents(month, search, course, status, enrollmentStatus);
    }

    @GetMapping("/students/{id}")
    public Map<String, Object> getStudentProfile(@PathVariable Integer id) {
        return studentService.getStudentProfile(id);
    }

    @GetMapping("/courses/count")
    public Map<String, Object> countByCourse(@RequestParam String course) {
        return courseService.countByCourse(course);
    }

    @PostMapping("/students")
    public ResponseEntity<Map<String, Object>> createStudent(@RequestBody Map<String, Object> body) {
        return ResponseEntity.status(HttpStatus.CREATED).body(studentService.createStudent(body));
    }

    @PutMapping("/students/{id}")
    public ResponseEntity<Map<String, Object>> updateStudent(
            @PathVariable Integer id,
            @RequestBody Map<String, Object> body
    ) {
        studentService.updateStudent(id, body);
        return ResponseEntity.ok(Collections.singletonMap("message", "Student updated"));
    }

    @PutMapping("/students/{id}/payment")
    public ResponseEntity<Map<String, Object>> updatePayment(
            @PathVariable Integer id,
            @RequestBody Map<String, Object> body
    ) {
        return ResponseEntity.ok(studentService.updatePayment(id, body));
    }

    @PutMapping("/students/{id}/status")
    public ResponseEntity<Map<String, Object>> updateEnrollmentStatus(
            @PathVariable Integer id,
            @RequestBody Map<String, Object> body
    ) {
        String status = body.get("enrollment_status") == null ? "" : body.get("enrollment_status").toString();
        return ResponseEntity.ok(studentService.updateEnrollmentStatus(id, status));
    }

    @DeleteMapping("/students/{id}")
    public ResponseEntity<Map<String, Object>> deleteStudent(@PathVariable Integer id) {
        studentService.deleteStudent(id);
        return ResponseEntity.ok(Collections.singletonMap("message", "Student deleted"));
    }

    @PostMapping("/students/{id}/photo")
    public ResponseEntity<Map<String, Object>> uploadPhoto(
            @PathVariable Integer id,
            @RequestParam("file") MultipartFile file
    ) {
        return ResponseEntity.ok(studentService.uploadPhoto(id, file));
    }

    @PostMapping("/courses")
    public ResponseEntity<Map<String, Object>> createCourse(@RequestBody Map<String, Object> body) {
        String name = body.get("name") == null ? "" : body.get("name").toString();
        return ResponseEntity.status(HttpStatus.CREATED).body(courseService.createCourse(name));
    }

    @PutMapping("/courses")
    public ResponseEntity<Map<String, Object>> renameCourse(@RequestBody Map<String, Object> body) {
        String oldName = body.get("old_name") == null ? "" : body.get("old_name").toString();
        String newName = body.get("new_name") == null ? "" : body.get("new_name").toString();
        return ResponseEntity.ok(courseService.renameCourse(oldName, newName));
    }

    @DeleteMapping("/courses")
    public ResponseEntity<Map<String, Object>> deleteCourse(@RequestParam String name) {
        courseService.deleteCourse(name);
        return ResponseEntity.ok(Collections.singletonMap("message", "Course removed"));
    }

    @DeleteMapping("/reset")
    public ResponseEntity<Map<String, Object>> resetAllData() {
        studentService.resetAllData();
        return ResponseEntity.ok(Collections.singletonMap("message", "All records deleted"));
    }
}
