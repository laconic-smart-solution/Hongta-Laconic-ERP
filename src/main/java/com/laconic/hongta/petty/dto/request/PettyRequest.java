package com.laconic.hongta.petty.dto.request;
import jakarta.validation.constraints.NotBlank; import jakarta.validation.constraints.NotNull; import java.math.BigDecimal;
public record PettyRequest(@NotBlank String deptCode, @NotNull BigDecimal amount, @NotBlank String purpose, Long linkId) {}
