package com.laconic.hongta.pricelist.model;

        import java.math.BigDecimal;
import java.time.LocalDateTime;

        public record PriceItem(
                long priceId, String brandName, String itemName, String sizeText, BigDecimal signPrice, BigDecimal installPrice, String unitName, String note, java.time.LocalDateTime createdAt
        ) {
        }
