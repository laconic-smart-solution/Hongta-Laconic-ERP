package com.laconic.hongta.product.dto.request;
import jakarta.validation.Valid; import jakarta.validation.constraints.NotBlank; import java.math.BigDecimal; import java.util.List;
public record ProductRequest(Long partId, String productCode, @NotBlank String productName, String matchKeys, String categoryName, String unitName, BigDecimal price, String notes, @Valid List<ProductStepRequest> steps) {}
