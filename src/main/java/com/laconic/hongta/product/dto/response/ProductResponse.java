package com.laconic.hongta.product.dto.response;
import com.laconic.hongta.product.model.Product; import com.laconic.hongta.product.model.ProductStep; import java.math.BigDecimal; import java.util.List;
public record ProductResponse(long productId, Long partId, String productCode, String productName, String matchKeys, String categoryName, String unitName, BigDecimal price, String notes, String activeFlag, List<ProductStep> steps) {
    public static ProductResponse from(Product row, boolean showMoney) { return new ProductResponse(row.productId(), row.partId(), row.productCode(), row.productName(), row.matchKeys(), row.categoryName(), row.unitName(), showMoney ? row.price() : null, row.notes(), row.activeFlag(), row.steps()); }
}
