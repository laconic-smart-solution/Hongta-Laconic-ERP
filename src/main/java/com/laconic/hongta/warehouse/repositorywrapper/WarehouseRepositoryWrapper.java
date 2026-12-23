package com.laconic.hongta.warehouse.repositorywrapper;
import com.laconic.hongta.common.PageResult; import com.laconic.hongta.common.SqlPage; import com.laconic.hongta.warehouse.model.StockItem; import com.laconic.hongta.warehouse.model.StockMove;
import com.laconic.hongta.warehouse.repository.WarehouseRepository; import com.laconic.hongta.warehouse.rowmapper.StockItemRowMapper; import com.laconic.hongta.warehouse.rowmapper.StockMoveRowMapper;
import java.math.BigDecimal; import java.util.List; import java.util.Optional;
import org.springframework.dao.DataAccessException; import org.springframework.jdbc.core.namedparam.*; import org.springframework.stereotype.Repository;
@Repository public class WarehouseRepositoryWrapper implements WarehouseRepository {
    private static final String BAL = "(SELECT NVL(SUM(CASE WHEN M.MOVE_TYPE = 'IN' AND M.STATUS_CODE = 'POSTED' THEN M.QTY WHEN M.MOVE_TYPE = 'OUT' AND M.STATUS_CODE = 'POSTED' THEN -M.QTY ELSE 0 END),0) FROM HT_STOCK_MOVE M WHERE M.ITEM_ID = I.ITEM_ID)";
    private static final String SEARCH = "SELECT I.ITEM_ID, I.PART_ID, I.PART_CODE, I.ITEM_NAME, I.UNIT_NAME, I.WAREHOUSE_CODE, I.MIN_QTY, I.ACTIVE_FLAG, " + BAL + " BALANCE FROM HT_STOCK_ITEM I WHERE NVL(I.ACTIVE_FLAG,'Y') = 'Y' AND (:q IS NULL OR UPPER(I.ITEM_NAME) LIKE '%' || UPPER(:q) || '%' OR UPPER(NVL(I.PART_CODE,' ')) LIKE '%' || UPPER(:q) || '%')";
    private static final String MOVE_COLS = "MOVE_ID, ITEM_ID, MOVE_TYPE, QTY, REASON, REF_EO_NO, STATUS_CODE, SIG1_BY, SIG1_AT, SIG2_BY, SIG2_AT, PHOTO_URL, CREATED_AT, CREATED_BY";
    private static final String MERGE_ONHAND = "MERGE INTO HT_ONHAND o USING (SELECT :partCode PART_CODE, :warehouse WAREHOUSE_CODE FROM DUAL) s ON (o.PART_CODE = s.PART_CODE AND NVL(o.WAREHOUSE_CODE,' ') = NVL(s.WAREHOUSE_CODE,' ')) WHEN MATCHED THEN UPDATE SET QTY = NVL(QTY,0) + :delta WHEN NOT MATCHED THEN INSERT (ONHAND_ID, PART_CODE, QTY, WAREHOUSE_CODE, STATUS, CREATION_DATE, CREATED_BY) VALUES (HT_ONHAND_SEQ.NEXTVAL, :partCode, :delta, :warehouse, 'A', SYSDATE, :actor)";
    private final NamedParameterJdbcTemplate jdbc; private final boolean onhandReady;
    public WarehouseRepositoryWrapper(NamedParameterJdbcTemplate jdbc) {
        this.jdbc = jdbc;
        Integer n = jdbc.queryForObject("SELECT COUNT(*) FROM USER_TABLES WHERE TABLE_NAME = 'HT_ONHAND'", new MapSqlParameterSource(), Integer.class);
        this.onhandReady = n != null && n > 0;
    }
    public PageResult<StockItem> search(String query, int page, int size) {
        int p = SqlPage.page(page), s = SqlPage.size(size);
        MapSqlParameterSource params = new MapSqlParameterSource("q", query);
        Long total = jdbc.queryForObject(SqlPage.count(SEARCH), params, Long.class);
        params.addValue("startRow", SqlPage.start(p, s)).addValue("endRow", SqlPage.end(p, s));
        return new PageResult<>(jdbc.query(SqlPage.wrap(SEARCH, "ITEM_NAME"), params, StockItemRowMapper.INSTANCE), total == null ? 0 : total, p, s);
    }
    public Optional<StockItem> findItem(long itemId) {
        String sql = "SELECT I.ITEM_ID, I.PART_ID, I.PART_CODE, I.ITEM_NAME, I.UNIT_NAME, I.WAREHOUSE_CODE, I.MIN_QTY, I.ACTIVE_FLAG, " + BAL + " BALANCE FROM HT_STOCK_ITEM I WHERE I.ITEM_ID = :itemId";
        return jdbc.query(sql, new MapSqlParameterSource("itemId", itemId), StockItemRowMapper.INSTANCE).stream().findFirst();
    }
    public long insertItem(StockItem row, String actor) {
        Long id = jdbc.queryForObject("SELECT HT_STOCK_ITEM_SEQ.NEXTVAL FROM DUAL", new MapSqlParameterSource(), Long.class);
        jdbc.update("INSERT INTO HT_STOCK_ITEM (ITEM_ID, PART_ID, PART_CODE, ITEM_NAME, UNIT_NAME, WAREHOUSE_CODE, MIN_QTY, ACTIVE_FLAG, CREATED_AT, CREATED_BY) VALUES (:id, :partId, :partCode, :itemName, :unitName, :warehouseCode, :minQty, 'Y', SYSDATE, :actor)",
            new MapSqlParameterSource().addValue("id", id).addValue("partId", row.partId()).addValue("partCode", row.partCode()).addValue("itemName", row.itemName()).addValue("unitName", row.unitName()).addValue("warehouseCode", row.warehouseCode()).addValue("minQty", row.minQty()).addValue("actor", actor));
        return id;
    }
    public long insertMove(StockMove row, String actor) {
        Long id = jdbc.queryForObject("SELECT HT_STOCK_MOVE_SEQ.NEXTVAL FROM DUAL", new MapSqlParameterSource(), Long.class);
        jdbc.update("INSERT INTO HT_STOCK_MOVE (MOVE_ID, ITEM_ID, MOVE_TYPE, QTY, REASON, REF_EO_NO, STATUS_CODE, PHOTO_URL, CREATED_AT, CREATED_BY) VALUES (:id, :itemId, :moveType, :qty, :reason, :refEoNo, :statusCode, :photoUrl, SYSDATE, :actor)",
            new MapSqlParameterSource().addValue("id", id).addValue("itemId", row.itemId()).addValue("moveType", row.moveType()).addValue("qty", row.qty()).addValue("reason", row.reason()).addValue("refEoNo", row.refEoNo()).addValue("statusCode", row.statusCode()).addValue("photoUrl", row.photoUrl()).addValue("actor", actor));
        return id;
    }
    public Optional<StockMove> findMove(long moveId) { return jdbc.query("SELECT " + MOVE_COLS + " FROM HT_STOCK_MOVE WHERE MOVE_ID = :id", new MapSqlParameterSource("id", moveId), StockMoveRowMapper.INSTANCE).stream().findFirst(); }
    public void markApproved(long moveId, String actor) { jdbc.update("UPDATE HT_STOCK_MOVE SET STATUS_CODE = 'APPROVED', SIG1_BY = :actor, SIG1_AT = SYSDATE WHERE MOVE_ID = :id", new MapSqlParameterSource().addValue("id", moveId).addValue("actor", actor)); }
    public void markPosted(long moveId, String actor) { jdbc.update("UPDATE HT_STOCK_MOVE SET STATUS_CODE = 'POSTED', SIG2_BY = :actor, SIG2_AT = SYSDATE WHERE MOVE_ID = :id", new MapSqlParameterSource().addValue("id", moveId).addValue("actor", actor)); }
    public BigDecimal balance(long itemId) { return jdbc.queryForObject("SELECT NVL(SUM(CASE WHEN MOVE_TYPE = 'IN' AND STATUS_CODE = 'POSTED' THEN QTY WHEN MOVE_TYPE = 'OUT' AND STATUS_CODE = 'POSTED' THEN -QTY ELSE 0 END),0) FROM HT_STOCK_MOVE WHERE ITEM_ID = :itemId", new MapSqlParameterSource("itemId", itemId), BigDecimal.class); }
    public void applyOnhand(String partCode, String warehouse, BigDecimal delta, String actor) {
        if (!onhandReady || partCode == null) return;
        try { jdbc.update(MERGE_ONHAND, new MapSqlParameterSource().addValue("partCode", partCode).addValue("warehouse", warehouse).addValue("delta", delta).addValue("actor", actor)); }
        catch (DataAccessException ignored) {}
    }
    public List<StockMove> trace(long itemId) { return jdbc.query("SELECT " + MOVE_COLS + " FROM HT_STOCK_MOVE WHERE ITEM_ID = :itemId ORDER BY MOVE_ID DESC", new MapSqlParameterSource("itemId", itemId), StockMoveRowMapper.INSTANCE); }
    public List<StockItem> idle(int days) {
        String sql = "SELECT I.ITEM_ID, I.PART_ID, I.PART_CODE, I.ITEM_NAME, I.UNIT_NAME, I.WAREHOUSE_CODE, I.MIN_QTY, I.ACTIVE_FLAG, " + BAL + " BALANCE FROM HT_STOCK_ITEM I WHERE NVL(I.ACTIVE_FLAG,'Y') = 'Y' AND NOT EXISTS (SELECT 1 FROM HT_STOCK_MOVE M WHERE M.ITEM_ID = I.ITEM_ID AND M.STATUS_CODE = 'POSTED' AND M.CREATED_AT >= SYSDATE - :days)";
        return jdbc.query(sql, new MapSqlParameterSource("days", days), StockItemRowMapper.INSTANCE);
    }
    public long insertJob(long itemId, String eoNo, BigDecimal qty, String actor) {
        Long id = jdbc.queryForObject("SELECT HT_STOCK_JOB_SEQ.NEXTVAL FROM DUAL", new MapSqlParameterSource(), Long.class);
        jdbc.update("INSERT INTO HT_STOCK_JOB (JOB_ID, ITEM_ID, EO_NO, QTY, STATUS_CODE, CREATED_AT, CREATED_BY) VALUES (:id, :itemId, :eoNo, :qty, 'OPEN', SYSDATE, :actor)", new MapSqlParameterSource().addValue("id", id).addValue("itemId", itemId).addValue("eoNo", eoNo).addValue("qty", qty).addValue("actor", actor));
        return id;
    }
}
