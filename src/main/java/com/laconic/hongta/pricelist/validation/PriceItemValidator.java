package com.laconic.hongta.pricelist.validation;

import com.laconic.hongta.common.BusinessException;
import com.laconic.hongta.pricelist.dto.request.PriceItemRequest;
import org.springframework.stereotype.Component;

@Component
public class PriceItemValidator {
    public void validate(PriceItemRequest request) {
        if (request.itemName().isBlank()) throw new BusinessException("Item name is required");
    }
}
