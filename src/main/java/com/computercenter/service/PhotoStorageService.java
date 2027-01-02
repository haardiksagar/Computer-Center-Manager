package com.computercenter.service;

import com.computercenter.exception.ApiException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.Resource;
import org.springframework.core.io.UrlResource;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.MediaTypeFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.util.UUID;

@Service
public class PhotoStorageService {

    private final Path uploadsRoot;
    private final Path studentsUploadDir;

    public PhotoStorageService(@Value("${app.data-dir:${user.home}/ComputerCenterData}") String dataDir) {
        this.uploadsRoot = Paths.get(dataDir, "uploads").toAbsolutePath().normalize();
        this.studentsUploadDir = this.uploadsRoot.resolve("students").normalize();
    }

    public String saveStudentPhoto(Integer studentId, MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Please select an image file.");
        }

        String original = file.getOriginalFilename() == null ? "" : file.getOriginalFilename().toLowerCase();
        String ext;
        if (original.endsWith(".png")) ext = ".png";
        else if (original.endsWith(".webp")) ext = ".webp";
        else if (original.endsWith(".gif")) ext = ".gif";
        else if (original.endsWith(".jpeg") || original.endsWith(".jpg")) ext = ".jpg";
        else {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Only JPG, PNG, WEBP, or GIF images are allowed.");
        }

        try {
            Files.createDirectories(studentsUploadDir);
            String filename = "student_" + studentId + "_" + UUID.randomUUID().toString().substring(0, 8) + ext;
            Path target = studentsUploadDir.resolve(filename);
            Files.copy(file.getInputStream(), target, StandardCopyOption.REPLACE_EXISTING);
            return "/uploads/students/" + filename;
        } catch (IOException ex) {
            throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "Failed to save profile photo.");
        }
    }

    public void deleteLocalPhoto(String photoUrl) {
        if (photoUrl == null || !photoUrl.startsWith("/uploads/")) return;
        try {
            String rel = photoUrl.substring("/uploads/".length());
            Path target = uploadsRoot.resolve(rel).toAbsolutePath().normalize();
            if (!target.startsWith(uploadsRoot)) return;
            Files.deleteIfExists(target);
        } catch (IOException ignored) {
        }
    }

    public LoadedPhoto loadStudentPhoto(String filename) {
        if (filename == null || filename.isBlank() || filename.contains("..")
                || filename.contains("/") || filename.contains("\\")) {
            return null;
        }
        try {
            Path file = studentsUploadDir.resolve(filename).normalize();
            if (!file.startsWith(studentsUploadDir)) {
                return null;
            }
            Resource resource = new UrlResource(file.toUri());
            if (!resource.exists() || !resource.isReadable()) {
                return null;
            }
            MediaType mediaType = MediaTypeFactory.getMediaType(resource)
                    .orElse(MediaType.APPLICATION_OCTET_STREAM);
            return new LoadedPhoto(resource, mediaType);
        } catch (Exception ex) {
            return null;
        }
    }

    public static class LoadedPhoto {
        private final Resource resource;
        private final MediaType mediaType;

        public LoadedPhoto(Resource resource, MediaType mediaType) {
            this.resource = resource;
            this.mediaType = mediaType;
        }

        public Resource getResource() {
            return resource;
        }

        public MediaType getMediaType() {
            return mediaType;
        }
    }
}
