package com.laconic.hongta.warehouse.dto.request;
import jakarta.validation.constraints.NotNull; import java.math.BigDecimal;
public record StockMoveRequest(@NotNull Long itemId, @NotNull BigDecimal qty, String reason, String refEoNo, String photoUrl) {}
