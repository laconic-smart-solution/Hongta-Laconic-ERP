package com.laconic.hongta.warehouse.dto.response;
import com.laconic.hongta.warehouse.model.StockItem; import java.math.BigDecimal;
public record StockItemResponse(long itemId, Long partId, String partCode, String itemName, String unitName, String warehouseCode, BigDecimal minQty, String activeFlag, BigDecimal balance) {
    public static StockItemResponse from(StockItem row) { return new StockItemResponse(row.itemId(), row.partId(), row.partCode(), row.itemName(), row.unitName(), row.warehouseCode(), row.minQty(), row.activeFlag(), row.balance()); }
}
