package com.laconic.hongta.integration.fileservice.dto;

/** Result of storing a file on the external file service. */
public record FileUploadResponse(
        String originalFileName,
        String storedFileName,
        String relativePath,
        String fileUrl) {
}
