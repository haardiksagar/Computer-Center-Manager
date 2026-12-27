package com.computercenter.repository;

import com.computercenter.model.Student;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface StudentRepository extends JpaRepository<Student, Integer> {
    List<Student> findAllByOrderByIdDesc();
    long countByCourseIgnoreCase(String course);
    List<Student> findByCourseIgnoreCase(String course);
    List<Student> findByPersonCodeOrderByIdAsc(String personCode);
}
