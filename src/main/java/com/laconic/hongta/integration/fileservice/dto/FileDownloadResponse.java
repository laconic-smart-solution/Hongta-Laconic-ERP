package com.laconic.hongta.integration.fileservice.dto;

import java.io.InputStream;

/** Proxied download from the file service. Caller must close {@link #body()}. */
public record FileDownloadResponse(
        InputStream body,
        String contentType,
        Long contentLength,
        String contentDisposition) {
}
