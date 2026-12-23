package com.laconic.hongta.project.dto.response;

import com.laconic.hongta.project.model.Project;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

public record ProjectResponse(
        long projectId, Long orderId, String eoNo, String orderType, Long customerId, String customerCode, String customerName, String quotationRefNo, String invoiceNo, String billingNo, String paymentCode, String srNo, String aiNo, String capexNo, String grNo, String poNo, String closeStatus, LocalDate closeDate, String closeBy, BigDecimal balanceAmount, BigDecimal amount, BigDecimal vatAmount, BigDecimal whtAmount, BigDecimal netAmount, String currentStage, String projectStatus, String issueFlag, String issueNote, String pinFlag, String pinNote, String ownerEmail, String ownerName, LocalDate soDate, LocalDate ivDate, String installStatus, LocalDate installDate, String needSiteVisit, String poNeeded, String aiNeeded, String stepNeeded, String cmNeeded, String capexNeeded, String grNeeded, String billingNeeded, String srNeeded, String drNeeded, String sfNeeded, String sxNeeded, String cancelStatus, String remark, LocalDateTime createdAt, String createdBy, LocalDateTime updatedAt, String updatedBy,
        List<StageResponse> stages
) {
    public static ProjectResponse from(Project row, boolean showMoney, List<StageResponse> stages) {
        return new ProjectResponse(row.projectId(), row.orderId(), row.eoNo(), row.orderType(), row.customerId(), row.customerCode(), row.customerName(), row.quotationRefNo(), row.invoiceNo(), row.billingNo(), row.paymentCode(), row.srNo(), row.aiNo(), row.capexNo(), row.grNo(), row.poNo(), row.closeStatus(), row.closeDate(), row.closeBy(), showMoney ? row.balanceAmount() : null, showMoney ? row.amount() : null, showMoney ? row.vatAmount() : null, showMoney ? row.whtAmount() : null, showMoney ? row.netAmount() : null, row.currentStage(), row.projectStatus(), row.issueFlag(), row.issueNote(), row.pinFlag(), row.pinNote(), row.ownerEmail(), row.ownerName(), row.soDate(), row.ivDate(), row.installStatus(), row.installDate(), row.needSiteVisit(), row.poNeeded(), row.aiNeeded(), row.stepNeeded(), row.cmNeeded(), row.capexNeeded(), row.grNeeded(), row.billingNeeded(), row.srNeeded(), row.drNeeded(), row.sfNeeded(), row.sxNeeded(), row.cancelStatus(), row.remark(), row.createdAt(), row.createdBy(), row.updatedAt(), row.updatedBy(), stages);
    }
}
