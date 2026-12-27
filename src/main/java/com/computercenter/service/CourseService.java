package com.computercenter.service;

import com.computercenter.exception.ApiException;
import com.computercenter.model.Course;
import com.computercenter.model.Student;
import com.computercenter.repository.CourseRepository;
import com.computercenter.repository.StudentRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

@Service
public class CourseService {

    private final CourseRepository courseRepo;
    private final StudentRepository studentRepo;

    public CourseService(CourseRepository courseRepo, StudentRepository studentRepo) {
        this.courseRepo = courseRepo;
        this.studentRepo = studentRepo;
    }

    @Transactional(readOnly = true)
    public List<Course> findAllOrdered() {
        return courseRepo.findAllByOrderByNameAsc();
    }

    @Transactional(readOnly = true)
    public Map<String, Object> countByCourse(String courseName) {
        String trimmed = courseName == null ? "" : courseName.trim();
        long count = studentRepo.countByCourseIgnoreCase(trimmed);
        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("course", trimmed);
        resp.put("enrolled", count);
        return resp;
    }

    @Transactional
    public String resolveCanonicalCourse(String courseName) {
        String trimmed = courseName == null ? "" : courseName.trim();
        Optional<Course> existing = courseRepo.findByNameIgnoreCase(trimmed);
        if (existing.isPresent()) {
            return existing.get().getName();
        }
        Course c = new Course();
        c.setName(trimmed);
        return courseRepo.save(c).getName();
    }

    @Transactional
    public Map<String, Object> createCourse(String name) {
        String trimmed = name == null ? "" : name.trim();
        if (trimmed.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Course name is required.");
        }
        if (courseRepo.findByNameIgnoreCase(trimmed).isPresent()) {
            throw new ApiException(HttpStatus.CONFLICT, "Course already exists.");
        }
        Course c = new Course();
        c.setName(trimmed);
        Course saved = courseRepo.save(c);
        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("id", saved.getId());
        resp.put("name", saved.getName());
        return resp;
    }

    @Transactional
    public Map<String, Object> renameCourse(String oldName, String newName) {
        String oldTrimmed = oldName == null ? "" : oldName.trim();
        String newTrimmed = newName == null ? "" : newName.trim();
        if (oldTrimmed.isEmpty() || newTrimmed.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Both old and new course names are required.");
        }

        Course existing = courseRepo.findByNameIgnoreCase(oldTrimmed)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Course not found."));

        if (!oldTrimmed.equalsIgnoreCase(newTrimmed)
                && courseRepo.findByNameIgnoreCase(newTrimmed).isPresent()) {
            throw new ApiException(HttpStatus.CONFLICT, "Target course name already exists.");
        }

        existing.setName(newTrimmed);
        courseRepo.save(existing);

        List<Student> students = studentRepo.findByCourseIgnoreCase(oldTrimmed);
        if (!students.isEmpty()) {
            for (Student s : students) {
                s.setCourse(newTrimmed);
            }
            studentRepo.saveAll(students);
        }

        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("old_name", oldTrimmed);
        resp.put("name", newTrimmed);
        return resp;
    }

    @Transactional
    public void deleteCourse(String name) {
        String trimmed = name == null ? "" : name.trim();
        if (trimmed.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Course name is required.");
        }
        long enrolled = studentRepo.countByCourseIgnoreCase(trimmed);
        if (enrolled > 0) {
            throw new ApiException(
                    HttpStatus.CONFLICT,
                    "Cannot remove \"" + trimmed + "\" while " + enrolled + " student(s) are enrolled."
            );
        }
        Course existing = courseRepo.findByNameIgnoreCase(trimmed)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Course not found."));
        courseRepo.delete(existing);
    }

    @Transactional
    public void deleteAllCourses() {
        courseRepo.deleteAllInBatch();
    }
}
