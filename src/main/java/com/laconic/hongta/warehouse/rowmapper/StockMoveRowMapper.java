package com.laconic.hongta.warehouse.rowmapper;
import com.laconic.hongta.common.Db; import com.laconic.hongta.warehouse.model.StockMove;
import java.sql.ResultSet; import java.sql.SQLException; import org.springframework.jdbc.core.RowMapper;
public final class StockMoveRowMapper implements RowMapper<StockMove> {
    public static final StockMoveRowMapper INSTANCE = new StockMoveRowMapper(); private StockMoveRowMapper() {}
    public StockMove mapRow(ResultSet rs, int n) throws SQLException {
        return new StockMove(rs.getLong("MOVE_ID"), rs.getLong("ITEM_ID"), Db.str(rs,"MOVE_TYPE"), Db.num(rs,"QTY"), Db.str(rs,"REASON"), Db.str(rs,"REF_EO_NO"), Db.str(rs,"STATUS_CODE"), Db.str(rs,"SIG1_BY"), Db.getTime(rs,"SIG1_AT"), Db.str(rs,"SIG2_BY"), Db.getTime(rs,"SIG2_AT"), Db.str(rs,"PHOTO_URL"), Db.getTime(rs,"CREATED_AT"), Db.str(rs,"CREATED_BY"));
    }
}
