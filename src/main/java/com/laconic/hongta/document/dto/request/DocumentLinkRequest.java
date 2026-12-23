package com.laconic.hongta.document.dto.request;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
public record DocumentLinkRequest(@NotNull Long projectId, @NotBlank String docType, @NotBlank String docNo) {}
