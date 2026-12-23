package com.laconic.hongta.pricelist.dto.request;

        import jakarta.validation.constraints.NotBlank;
import java.math.BigDecimal;

        public record PriceItemRequest(
                String brandName, @NotBlank String itemName, String sizeText, BigDecimal signPrice, BigDecimal installPrice, String unitName, String note
        ) {
        }
