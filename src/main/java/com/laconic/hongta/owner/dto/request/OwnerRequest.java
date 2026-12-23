package com.laconic.hongta.owner.dto.request;
import jakarta.validation.constraints.NotBlank; import jakarta.validation.constraints.NotNull;
public record OwnerRequest(@NotNull Long orderId, @NotBlank String stageCode, Long employeeId, @NotBlank String employeeName) {}
