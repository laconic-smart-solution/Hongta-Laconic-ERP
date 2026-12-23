package com.laconic.hongta.installer.model;

        import java.math.BigDecimal;
import java.time.LocalDateTime;

        public record Installer(
                long installerId, String installerName, String phone, String lineId, String zoneName, BigDecimal feeAmount, String notes, String activeFlag, java.time.LocalDateTime createdAt, String createdBy
        ) {
        }
