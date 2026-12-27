package com.computercenter.repository;

import com.computercenter.model.Payment;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface PaymentRepository extends JpaRepository<Payment, Integer> {
    List<Payment> findByMonth(String month);
    Optional<Payment> findByStudentIdAndMonth(Integer studentId, String month);
    List<Payment> findByStudentIdOrderByMonthDesc(Integer studentId);
    void deleteByStudentId(Integer studentId);
}
