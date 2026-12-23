package com.laconic.hongta.upload.web;

import com.laconic.hongta.integration.fileservice.dto.FileDownloadResponse;
import com.laconic.hongta.integration.fileservice.service.FileStorageService;
import org.springframework.core.io.InputStreamResource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.util.StringUtils;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/files")
public class FileController {

    private final FileStorageService fileStorageService;

    public FileController(FileStorageService fileStorageService) {
        this.fileStorageService = fileStorageService;
    }

    @GetMapping
    public ResponseEntity<InputStreamResource> download(@RequestParam(required = false) String relativePath) {
        FileDownloadResponse file = fileStorageService.download(relativePath);
        ResponseEntity.BodyBuilder response = ResponseEntity.ok().contentType(parseMediaType(file.contentType()));
        if (file.contentLength() != null && file.contentLength() >= 0) {
            response.contentLength(file.contentLength());
        }
        if (StringUtils.hasText(file.contentDisposition())) {
            response.header(HttpHeaders.CONTENT_DISPOSITION, file.contentDisposition());
        }
        return response.body(new InputStreamResource(file.body()));
    }

    private static MediaType parseMediaType(String contentType) {
        if (!StringUtils.hasText(contentType)) {
            return MediaType.APPLICATION_OCTET_STREAM;
        }
        try {
            return MediaType.parseMediaType(contentType);
        } catch (RuntimeException ex) {
            return MediaType.APPLICATION_OCTET_STREAM;
        }
    }
}
