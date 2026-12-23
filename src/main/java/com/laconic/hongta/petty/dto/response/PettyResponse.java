package com.laconic.hongta.petty.dto.response;
import com.laconic.hongta.petty.model.PettyCash; import java.math.BigDecimal; import java.time.LocalDateTime;
public record PettyResponse(long pettyId, Long linkId, String reqNo, String deptCode, BigDecimal amount, String purpose, String statusCode, String requesterEmail, String approvedBy, String paidBy, String slipUrl, String expressNo, String clearNote, LocalDateTime createdAt) {
    public static PettyResponse from(PettyCash row, boolean showMoney) { return new PettyResponse(row.pettyId(), row.linkId(), row.reqNo(), row.deptCode(), showMoney ? row.amount() : null, row.purpose(), row.statusCode(), row.requesterEmail(), row.approvedBy(), row.paidBy(), row.slipUrl(), row.expressNo(), row.clearNote(), row.createdAt()); }
}
