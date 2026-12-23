package com.laconic.hongta.upload.web;

import com.laconic.hongta.common.AccessGuard;
import com.laconic.hongta.common.ApiResponse;
import com.laconic.hongta.common.BusinessException;
import com.laconic.hongta.integration.fileservice.dto.FileUploadResponse;
import com.laconic.hongta.integration.fileservice.service.FileStorageService;
import com.laconic.hongta.upload.dto.UploadResponse;
import java.util.Locale;
import java.util.Set;
import org.springframework.http.MediaType;
import org.springframework.util.StringUtils;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/v1/uploads")
public class UploadController {

    private static final Set<String> FOLDERS = Set.of(
            "signatures", "petty", "po", "design", "support", "idcard");

    private final FileStorageService fileStorageService;
    private final AccessGuard access;

    public UploadController(FileStorageService fileStorageService, AccessGuard access) {
        this.fileStorageService = fileStorageService;
        this.access = access;
    }

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ApiResponse<UploadResponse> upload(
            @RequestPart("file") MultipartFile file,
            @RequestParam(value = "folder", required = false) String folder) {
        access.current();
        String segment = normalizeFolder(folder);
        String folderPath = fileStorageService.buildFolderPath(segment);
        FileUploadResponse uploaded = fileStorageService.upload(file, folderPath);
        return ApiResponse.ok(new UploadResponse(
                uploaded.relativePath(), uploaded.originalFileName(), uploaded.storedFileName()));
    }

    private static String normalizeFolder(String folder) {
        String raw = StringUtils.hasText(folder) ? folder.trim().toLowerCase(Locale.ROOT) : "support";
        // Old Drive kind name for petty cash.
        if ("pettycash".equals(raw)) {
            raw = "petty";
        }
        if (!FOLDERS.contains(raw)) {
            throw new BusinessException("Unknown upload folder: " + folder);
        }
        return raw;
    }
}
