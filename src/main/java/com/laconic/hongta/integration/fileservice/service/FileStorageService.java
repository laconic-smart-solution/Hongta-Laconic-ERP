package com.laconic.hongta.integration.fileservice.service;

import com.laconic.hongta.integration.fileservice.dto.FileDownloadResponse;
import com.laconic.hongta.integration.fileservice.dto.FileUploadResponse;
import org.springframework.web.multipart.MultipartFile;

public interface FileStorageService {

    boolean isConfigured();

    FileUploadResponse upload(MultipartFile file, String folderPath);

    FileUploadResponse upload(byte[] bytes, String originalFileName, String mimeType, String folderPath);

    FileDownloadResponse download(String relativePath);

    String buildFileUrl(String relativePath);

    /** {@code hongta/<testing|production>/<segments...>}, e.g. {@code hongta/testing/signatures}. */
    String buildFolderPath(String... segments);
}
