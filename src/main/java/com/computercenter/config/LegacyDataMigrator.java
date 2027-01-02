package com.computercenter.config;

import java.io.IOException;
import java.nio.file.*;
import java.nio.file.attribute.BasicFileAttributes;

/**
 * One-time migration that copies legacy ./data and ./uploads from the app folder
 * into the persistent user data directory if the target DB does not exist yet.
 */
public final class LegacyDataMigrator {

    private LegacyDataMigrator() {}

    public static void migrateIfNeeded(String[] args) {
        String targetBase = resolveDataDir(args);
        Path targetDb = Paths.get(targetBase, "data", "computercenter.mv.db");
        Path legacyDb = Paths.get("data", "computercenter.mv.db");

        if (Files.exists(targetDb) || !Files.exists(legacyDb)) {
            return;
        }

        try {
            copyDirectoryIfExists(Paths.get("data"), Paths.get(targetBase, "data"));
            copyDirectoryIfExists(Paths.get("uploads"), Paths.get(targetBase, "uploads"));
        } catch (IOException ignored) {
        }
    }

    private static String resolveDataDir(String[] args) {
        if (args != null) {
            for (String arg : args) {
                if (arg != null && arg.startsWith("--app.data-dir=")) {
                    String val = arg.substring("--app.data-dir=".length()).trim();
                    if (!val.isEmpty()) return val;
                }
            }
        }
        return System.getProperty("user.home") + "/ComputerCenterData";
    }

    private static void copyDirectoryIfExists(Path source, Path target) throws IOException {
        if (!Files.exists(source)) return;
        Files.walkFileTree(source, new SimpleFileVisitor<>() {
            @Override
            public FileVisitResult preVisitDirectory(Path dir, BasicFileAttributes attrs) throws IOException {
                Files.createDirectories(target.resolve(source.relativize(dir)));
                return FileVisitResult.CONTINUE;
            }

            @Override
            public FileVisitResult visitFile(Path file, BasicFileAttributes attrs) throws IOException {
                Path dest = target.resolve(source.relativize(file));
                if (!Files.exists(dest)) {
                    Files.copy(file, dest, StandardCopyOption.COPY_ATTRIBUTES);
                }
                return FileVisitResult.CONTINUE;
            }
        });
    }
}
