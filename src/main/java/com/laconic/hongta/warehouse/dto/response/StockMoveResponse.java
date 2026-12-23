package com.laconic.hongta.warehouse.dto.response;
import com.laconic.hongta.warehouse.model.StockMove; import java.math.BigDecimal; import java.time.LocalDateTime;
public record StockMoveResponse(long moveId, long itemId, String moveType, BigDecimal qty, String reason, String refEoNo, String statusCode, String sig1By, LocalDateTime sig1At, String sig2By, LocalDateTime sig2At, String photoUrl, LocalDateTime createdAt, String createdBy) {
    public static StockMoveResponse from(StockMove row) { return new StockMoveResponse(row.moveId(), row.itemId(), row.moveType(), row.qty(), row.reason(), row.refEoNo(), row.statusCode(), row.sig1By(), row.sig1At(), row.sig2By(), row.sig2At(), row.photoUrl(), row.createdAt(), row.createdBy()); }
}
