package com.laconic.hongta.docfile.dto.request;
import jakarta.validation.constraints.NotBlank; import jakarta.validation.constraints.NotNull;
public record DocFileRequest(@NotBlank String sourceType, @NotNull Long sourceId, String fileName, @NotBlank String fileUrl, String fileType) {}
