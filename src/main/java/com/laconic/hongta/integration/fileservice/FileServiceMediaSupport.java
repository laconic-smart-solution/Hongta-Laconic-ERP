package com.laconic.hongta.integration.fileservice;

import com.laconic.hongta.integration.fileservice.dto.NormalizedMediaUpload;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

public final class FileServiceMediaSupport {

    public static final String KIND_VIDEO = "video";
    public static final String KIND_IMAGE = "image";
    public static final String KIND_OTHER = "other";
    public static final String FOLDER_VIDEOS = "videos";
    public static final String FOLDER_IMAGES = "images";

    private static final Set<String> VIDEO_EXTENSIONS = Set.of("mp4", "webm", "mov", "m4v", "mkv", "avi");
    private static final Set<String> IMAGE_EXTENSIONS = Set.of("png", "jpg", "jpeg", "gif", "webp");
    private static final Map<String, String> MIME_BY_VIDEO_EXT = Map.of(
            "mp4", "video/mp4",
            "webm", "video/webm",
            "mov", "video/quicktime",
            "m4v", "video/mp4",
            "mkv", "video/x-matroska",
            "avi", "video/x-msvideo");

    private FileServiceMediaSupport() {
    }

    public record UploadAttempt(String fileName, String mimeType, String folderPath) {
    }

    public static String extFromName(String name) {
        if (name == null) {
            return "";
        }
        int i = name.lastIndexOf('.');
        return i >= 0 ? name.substring(i + 1).toLowerCase() : "";
    }

    public static boolean isVideoUpload(String originalName, String mimeType) {
        String mt = lower(mimeType);
        if (mt.startsWith("video/")) {
            return true;
        }
        return VIDEO_EXTENSIONS.contains(extFromName(originalName));
    }

    public static NormalizedMediaUpload normalize(String originalName, String mimeType, FileStoragePathBuilder paths) {
        String base = safeBaseName(originalName);
        String mime = lower(mimeType);
        String ext = extFromName(base);

        if (isVideoUpload(base, mime)) {
            boolean knownExt = !ext.isEmpty() && VIDEO_EXTENSIONS.contains(ext);
            String resolvedExt = knownExt ? ext : "mp4";
            String stemSource = knownExt ? base : base.replaceFirst("\\.[^.]+$", "");
            if (stemSource.isEmpty()) {
                stemSource = base;
            }
            String fileName = withExtension(stemSource, resolvedExt);
            String resolvedMime = mime.startsWith("video/") && !"application/octet-stream".equals(mime)
                    ? mime
                    : MIME_BY_VIDEO_EXT.getOrDefault(resolvedExt, "video/mp4");
            return new NormalizedMediaUpload(fileName, resolvedMime, KIND_VIDEO, paths.buildFolderPath(FOLDER_VIDEOS));
        }

        if (mime.startsWith("image/") || IMAGE_EXTENSIONS.contains(ext)) {
            return new NormalizedMediaUpload(
                    base,
                    mime.isEmpty() ? "image/png" : mime,
                    KIND_IMAGE,
                    paths.buildFolderPath(FOLDER_IMAGES));
        }

        return new NormalizedMediaUpload(
                base,
                mime.isEmpty() ? "application/octet-stream" : mime,
                KIND_OTHER,
                null);
    }

    public static String ensureFileNameHasExtension(String fileName, String mimeType) {
        String t = safeBaseName(fileName);
        if (t.matches(".*\\.[a-zA-Z0-9]{1,16}$")) {
            return t;
        }
        String mime = lower(mimeType);
        if (mime.startsWith("video/")) {
            if (mime.contains("webm")) {
                return t + ".webm";
            }
            if (mime.contains("quicktime")) {
                return t + ".mov";
            }
            return t + ".mp4";
        }
        if (mime.startsWith("image/")) {
            if (mime.contains("jpeg") || mime.contains("jpg")) {
                return t + ".jpg";
            }
            if (mime.contains("png")) {
                return t + ".png";
            }
            if (mime.contains("webp")) {
                return t + ".webp";
            }
            if (mime.contains("gif")) {
                return t + ".gif";
            }
            return t + ".png";
        }
        if (mime.contains("pdf")) {
            return t + ".pdf";
        }
        return t + ".bin";
    }

    public static List<UploadAttempt> buildVideoUploadAttempts(NormalizedMediaUpload normalized, String folderPath) {
        String stem = stemFromFileName(normalized.fileName());
        String fp = folderPath != null && !folderPath.isBlank() ? folderPath.trim() : normalized.folderPath();
        List<UploadAttempt> attempts = new ArrayList<>();
        attempts.add(new UploadAttempt(normalized.fileName(), normalized.mimeType(), fp));
        attempts.add(new UploadAttempt(stem + ".mov", "video/quicktime", fp));
        attempts.add(new UploadAttempt(stem + ".webm", "video/webm", fp));
        attempts.add(new UploadAttempt(normalized.fileName(), normalized.mimeType(), null));
        attempts.add(new UploadAttempt(stem + ".mov", "video/quicktime", null));
        attempts.add(new UploadAttempt(stem + ".bin", "application/octet-stream", fp));
        attempts.add(new UploadAttempt(UUID.randomUUID() + ".mov", "video/quicktime", fp));

        Set<String> seen = new LinkedHashSet<>();
        List<UploadAttempt> unique = new ArrayList<>();
        for (UploadAttempt a : attempts) {
            String key = a.fileName() + "|" + a.mimeType() + "|" + (a.folderPath() == null ? "" : a.folderPath());
            if (seen.add(key)) {
                unique.add(a);
            }
        }
        return unique;
    }

    private static String stemFromFileName(String fileName) {
        int dot = fileName.lastIndexOf('.');
        String base = dot > 0 ? fileName.substring(0, dot) : fileName;
        String cleaned = base.replaceAll("[^\\w.-]+", "_");
        return cleaned.isEmpty() ? "video" : cleaned;
    }

    private static String withExtension(String baseName, String ext) {
        String suffix = "." + ext;
        if (baseName.toLowerCase().endsWith(suffix)) {
            return baseName;
        }
        int dot = baseName.lastIndexOf('.');
        if (dot > 0 && dot < baseName.length() - 1) {
            return baseName.substring(0, dot) + suffix;
        }
        return baseName + suffix;
    }

    private static String safeBaseName(String name) {
        String t = (name == null ? "" : name).trim().replaceAll("[/\\\\]", "_");
        return t.isEmpty() ? "upload" : t;
    }

    private static String lower(String value) {
        return value == null ? "" : value.trim().toLowerCase();
    }
}
