package com.laconic.hongta.installer.dto.request;

        import jakarta.validation.constraints.NotBlank;
import java.math.BigDecimal;

        public record InstallerRequest(
                @NotBlank String installerName, String phone, String lineId, String zoneName, BigDecimal feeAmount, String notes, String activeFlag
        ) {
        }
