package com.laconic.hongta.installer.dto.response;

        import com.laconic.hongta.installer.model.Installer;
        import java.math.BigDecimal;
import java.time.LocalDateTime;

        public record InstallerResponse(
                long installerId, String installerName, String phone, String lineId, String zoneName, BigDecimal feeAmount, String notes, String activeFlag, java.time.LocalDateTime createdAt, String createdBy
        ) {
            public static InstallerResponse from(Installer row, boolean showMoney) {
                return new InstallerResponse(row.installerId(), row.installerName(), row.phone(), row.lineId(), row.zoneName(), showMoney ? row.feeAmount() : null, row.notes(), row.activeFlag(), row.createdAt(), row.createdBy());
            }
        }
