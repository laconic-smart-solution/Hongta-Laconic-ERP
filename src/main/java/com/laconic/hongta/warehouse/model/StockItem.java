package com.laconic.hongta.warehouse.model;
import java.math.BigDecimal;
public record StockItem(long itemId, Long partId, String partCode, String itemName, String unitName, String warehouseCode, BigDecimal minQty, String activeFlag, BigDecimal balance) {}
