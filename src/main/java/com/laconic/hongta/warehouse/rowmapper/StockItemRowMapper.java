package com.laconic.hongta.warehouse.rowmapper;
import com.laconic.hongta.common.Db; import com.laconic.hongta.warehouse.model.StockItem;
import java.sql.ResultSet; import java.sql.SQLException; import org.springframework.jdbc.core.RowMapper;
public final class StockItemRowMapper implements RowMapper<StockItem> {
    public static final StockItemRowMapper INSTANCE = new StockItemRowMapper(); private StockItemRowMapper() {}
    public StockItem mapRow(ResultSet rs, int n) throws SQLException {
        return new StockItem(rs.getLong("ITEM_ID"), Db.lng(rs,"PART_ID"), Db.str(rs,"PART_CODE"), Db.str(rs,"ITEM_NAME"), Db.str(rs,"UNIT_NAME"), Db.str(rs,"WAREHOUSE_CODE"), Db.num(rs,"MIN_QTY"), Db.str(rs,"ACTIVE_FLAG"), Db.num(rs,"BALANCE"));
    }
}
