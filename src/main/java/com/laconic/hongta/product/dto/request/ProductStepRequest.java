package com.laconic.hongta.product.dto.request;
import jakarta.validation.constraints.NotBlank;
public record ProductStepRequest(@NotBlank String stepKey, String stepLabel, String deptName, Integer sortNo, String customFlag) {}
