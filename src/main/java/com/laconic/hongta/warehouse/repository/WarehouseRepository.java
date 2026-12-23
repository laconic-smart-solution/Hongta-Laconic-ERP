package com.laconic.hongta.warehouse.repository;
import com.laconic.hongta.common.PageResult; import com.laconic.hongta.warehouse.model.StockItem; import com.laconic.hongta.warehouse.model.StockMove;
import java.math.BigDecimal; import java.util.List; import java.util.Optional;
public interface WarehouseRepository {
    PageResult<StockItem> search(String query, int page, int size);
    Optional<StockItem> findItem(long itemId);
    long insertItem(StockItem row, String actor);
    long insertMove(StockMove row, String actor);
    Optional<StockMove> findMove(long moveId);
    void markApproved(long moveId, String actor);
    void markPosted(long moveId, String actor);
    BigDecimal balance(long itemId);
    void applyOnhand(String partCode, String warehouse, BigDecimal delta, String actor);
    List<StockMove> trace(long itemId);
    List<StockItem> idle(int days);
    long insertJob(long itemId, String eoNo, BigDecimal qty, String actor);
}
