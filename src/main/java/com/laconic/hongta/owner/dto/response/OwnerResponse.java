package com.laconic.hongta.owner.dto.response;
import com.laconic.hongta.owner.model.OrderOwner;
public record OwnerResponse(long ownerId, long orderId, String stageCode, Long employeeId, String employeeName) {
    public static OwnerResponse from(OrderOwner row) { return new OwnerResponse(row.ownerId(), row.orderId(), row.stageCode(), row.employeeId(), row.employeeName()); }
}
