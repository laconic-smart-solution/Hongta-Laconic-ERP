package com.laconic.hongta.prodboard.dto.request;
import jakarta.validation.constraints.NotBlank;
public record ShotRequest(Long projectId, Integer stepIndex, @NotBlank String fileUrl) {}
