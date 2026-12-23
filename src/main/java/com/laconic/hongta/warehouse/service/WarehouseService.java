package com.laconic.hongta.warehouse.service;
import com.laconic.hongta.common.PageResponse; import com.laconic.hongta.warehouse.dto.request.StockItemRequest; import com.laconic.hongta.warehouse.dto.request.StockMoveRequest;
import com.laconic.hongta.warehouse.dto.response.StockItemResponse; import com.laconic.hongta.warehouse.dto.response.StockMoveResponse; import java.math.BigDecimal; import java.util.List;
public interface WarehouseService {
    PageResponse<StockItemResponse> search(String query, int page, int size);
    StockItemResponse createItem(StockItemRequest request);
    StockMoveResponse receive(StockMoveRequest request);
    StockMoveResponse issue(StockMoveRequest request);
    StockMoveResponse approve(long moveId);
    StockMoveResponse approveSecond(long moveId);
    List<StockMoveResponse> trace(long itemId);
    List<StockItemResponse> idle();
    long openJob(long itemId, String eoNo, BigDecimal qty);
}
