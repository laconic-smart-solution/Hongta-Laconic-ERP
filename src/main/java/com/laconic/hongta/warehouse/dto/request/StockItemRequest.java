package com.laconic.hongta.warehouse.dto.request;
import jakarta.validation.constraints.NotBlank; import java.math.BigDecimal;
public record StockItemRequest(Long partId, String partCode, @NotBlank String itemName, String unitName, String warehouseCode, BigDecimal minQty) {}
