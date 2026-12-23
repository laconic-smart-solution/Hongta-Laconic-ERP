package com.laconic.hongta.document.rowmapper;
import com.laconic.hongta.common.Db;
import com.laconic.hongta.document.model.ErpDoc;
import java.sql.ResultSet;
import java.sql.SQLException;
import org.springframework.jdbc.core.RowMapper;
public final class ErpDocRowMapper implements RowMapper<ErpDoc> {
    public static final ErpDocRowMapper INSTANCE = new ErpDocRowMapper();
    private ErpDocRowMapper() {}
    @Override public ErpDoc mapRow(ResultSet rs, int rowNum) throws SQLException {
        return new ErpDoc(Db.lng(rs, "ERP_ID"), Db.str(rs, "DOC_NO"), Db.num(rs, "AMOUNT"), Db.getDate(rs, "DOC_DATE"), Db.lng(rs, "CUSTOMER_ID"), Db.str(rs, "CUSTOMER_NAME"), Db.str(rs, "ORDER_TYPE"));
    }
}
