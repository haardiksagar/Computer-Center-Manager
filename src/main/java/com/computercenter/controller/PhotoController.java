package com.computercenter.controller;

import com.computercenter.service.PhotoStorageService;
import org.springframework.core.io.Resource;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class PhotoController {

    private final PhotoStorageService photoStorageService;

    public PhotoController(PhotoStorageService photoStorageService) {
        this.photoStorageService = photoStorageService;
    }

    @GetMapping("/uploads/students/{filename:.+}")
    public ResponseEntity<Resource> serveStudentPhoto(@PathVariable String filename) {
        PhotoStorageService.LoadedPhoto loaded = photoStorageService.loadStudentPhoto(filename);
        if (loaded == null) {
            return ResponseEntity.notFound().build();
        }
        return ResponseEntity.ok().contentType(loaded.getMediaType()).body(loaded.getResource());
    }
}
