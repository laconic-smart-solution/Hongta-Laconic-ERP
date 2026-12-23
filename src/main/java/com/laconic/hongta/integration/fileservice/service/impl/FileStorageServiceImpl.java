package com.laconic.hongta.integration.fileservice.service.impl;

import com.laconic.hongta.common.BusinessException;
import com.laconic.hongta.integration.fileservice.FileServiceClient;
import com.laconic.hongta.integration.fileservice.FileServiceException;
import com.laconic.hongta.integration.fileservice.FileServiceMediaSupport;
import com.laconic.hongta.integration.fileservice.FileServiceMediaSupport.UploadAttempt;
import com.laconic.hongta.integration.fileservice.FileStoragePathBuilder;
import com.laconic.hongta.integration.fileservice.dto.FileDownloadResponse;
import com.laconic.hongta.integration.fileservice.dto.FileServiceUploadData;
import com.laconic.hongta.integration.fileservice.dto.FileUploadResponse;
import com.laconic.hongta.integration.fileservice.dto.NormalizedMediaUpload;
import com.laconic.hongta.integration.fileservice.service.FileStorageService;
import java.io.IOException;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;
import org.springframework.web.multipart.MultipartFile;

@Service
public class FileStorageServiceImpl implements FileStorageService {

    private static final int MAX_RELATIVE_PATH_LENGTH = 1024;

    private final FileServiceClient fileServiceClient;
    private final FileStoragePathBuilder pathBuilder;

    public FileStorageServiceImpl(FileServiceClient fileServiceClient, FileStoragePathBuilder pathBuilder) {
        this.fileServiceClient = fileServiceClient;
        this.pathBuilder = pathBuilder;
    }

    @Override
    public boolean isConfigured() {
        return fileServiceClient.isConfigured();
    }

    @Override
    public FileUploadResponse upload(MultipartFile file, String folderPath) {
        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException("file is required");
        }
        byte[] bytes;
        try {
            bytes = file.getBytes();
        } catch (IOException ex) {
            throw new BusinessException("Unable to read uploaded file");
        }
        return upload(bytes, file.getOriginalFilename(), file.getContentType(), folderPath);
    }

    @Override
    public FileUploadResponse upload(byte[] bytes, String originalFileName, String mimeType, String folderPath) {
        if (bytes == null || bytes.length == 0) {
            throw new IllegalArgumentException("file is required");
        }
        NormalizedMediaUpload normalized = FileServiceMediaSupport.normalize(originalFileName, mimeType, pathBuilder);
        String targetFolder = StringUtils.hasText(folderPath) ? folderPath.trim() : normalized.folderPath();

        FileServiceUploadData uploaded;
        if (!normalized.isVideo()) {
            uploaded = fileServiceClient.upload(bytes, normalized.fileName(), normalized.mimeType(), targetFolder);
        } else {
            uploaded = uploadVideoWithFallbacks(bytes, normalized, targetFolder);
        }
        return toResponse(uploaded, originalFileName);
    }

    @Override
    public FileDownloadResponse download(String relativePath) {
        return fileServiceClient.download(requireSafeRelativePath(relativePath));
    }

    @Override
    public String buildFileUrl(String relativePath) {
        if (!StringUtils.hasText(relativePath)) {
            throw new IllegalArgumentException("relativePath is required");
        }
        return fileServiceClient.buildFileUrl(relativePath);
    }

    @Override
    public String buildFolderPath(String... segments) {
        return pathBuilder.buildFolderPath(segments);
    }

    private FileServiceUploadData uploadVideoWithFallbacks(
            byte[] bytes, NormalizedMediaUpload normalized, String folderPath) {
        FileServiceException lastError = null;
        for (UploadAttempt attempt : FileServiceMediaSupport.buildVideoUploadAttempts(normalized, folderPath)) {
            try {
                return fileServiceClient.upload(bytes, attempt.fileName(), attempt.mimeType(), attempt.folderPath());
            } catch (FileServiceException ex) {
                lastError = ex;
                if (!ex.isUnsupportedType()) {
                    throw ex;
                }
            }
        }
        throw lastError != null ? lastError : new FileServiceException("File service upload failed", 0);
    }

    private static String requireSafeRelativePath(String relativePath) {
        if (!StringUtils.hasText(relativePath)) {
            throw new IllegalArgumentException("relativePath is required");
        }
        String path = relativePath.trim();
        if (path.length() > MAX_RELATIVE_PATH_LENGTH
                || path.startsWith("/")
                || path.contains("\\")
                || path.contains(":")
                || ("/" + path + "/").contains("/../")) {
            throw new IllegalArgumentException("Invalid relativePath");
        }
        return path;
    }

    private static FileUploadResponse toResponse(FileServiceUploadData uploaded, String originalFileName) {
        String relativePath = uploaded.getRelativePath().trim();
        String original = StringUtils.hasText(uploaded.getOriginalFileName())
                ? uploaded.getOriginalFileName().trim()
                : (originalFileName == null ? "" : originalFileName.trim());
        String stored = StringUtils.hasText(uploaded.getStoredFileName())
                ? uploaded.getStoredFileName().trim()
                : relativePath.substring(relativePath.lastIndexOf('/') + 1);
        String fileUrl = StringUtils.hasText(uploaded.getFileUrl()) ? uploaded.getFileUrl().trim() : relativePath;
        return new FileUploadResponse(original, stored, relativePath, fileUrl);
    }
}
