package com.laconic.hongta.warehouse.validation;
import com.laconic.hongta.common.BusinessException; import com.laconic.hongta.warehouse.dto.request.StockMoveRequest;
import org.springframework.stereotype.Component;
@Component public class WarehouseValidator { public void validateQty(StockMoveRequest request) { if (request.qty().signum() <= 0) throw new BusinessException("Quantity must be greater than zero"); } }
