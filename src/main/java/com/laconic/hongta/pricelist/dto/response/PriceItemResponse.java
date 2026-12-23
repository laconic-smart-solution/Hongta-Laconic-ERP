package com.laconic.hongta.pricelist.dto.response;

        import com.laconic.hongta.pricelist.model.PriceItem;
        import java.math.BigDecimal;
import java.time.LocalDateTime;

        public record PriceItemResponse(
                long priceId, String brandName, String itemName, String sizeText, BigDecimal signPrice, BigDecimal installPrice, String unitName, String note, java.time.LocalDateTime createdAt
        ) {
            public static PriceItemResponse from(PriceItem row, boolean showMoney) {
                return new PriceItemResponse(row.priceId(), row.brandName(), row.itemName(), row.sizeText(), showMoney ? row.signPrice() : null, showMoney ? row.installPrice() : null, row.unitName(), row.note(), row.createdAt());
            }
        }
