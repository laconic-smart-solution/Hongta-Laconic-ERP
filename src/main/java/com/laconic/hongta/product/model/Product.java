package com.laconic.hongta.product.model;
import java.math.BigDecimal; import java.util.List;
public record Product(long productId, Long partId, String productCode, String productName, String matchKeys, String categoryName, String unitName, BigDecimal price, String notes, String activeFlag, List<ProductStep> steps) {}
