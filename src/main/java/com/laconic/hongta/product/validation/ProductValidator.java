package com.laconic.hongta.product.validation;
import com.laconic.hongta.common.BusinessException; import com.laconic.hongta.common.HongtaConstants; import com.laconic.hongta.product.dto.request.ProductRequest;
import org.springframework.stereotype.Component;
@Component public class ProductValidator { public void validate(ProductRequest request) { if (request.steps() == null) return; for (var step : request.steps()) { if (!"Y".equalsIgnoreCase(step.customFlag()) && !HongtaConstants.PROD_STEP_KEYS.contains(step.stepKey())) throw new BusinessException("Unknown production step " + step.stepKey()); } } }
