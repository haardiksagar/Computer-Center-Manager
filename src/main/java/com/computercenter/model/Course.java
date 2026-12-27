package com.computercenter.model;

import jakarta.persistence.*;

@Entity
@Table(
    name = "courses",
    uniqueConstraints = @UniqueConstraint(name = "UQ_course_name", columnNames = {"name"})
)
public class Course {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Integer id;

    @Column(nullable = false, length = 120)
    private String name;

    public Integer getId() {
        return id;
    }

    public void setId(Integer id) {
        this.id = id;
    }

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }
}
