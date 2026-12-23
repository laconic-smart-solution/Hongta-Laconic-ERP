package com.laconic.hongta.petty.rowmapper;
import com.laconic.hongta.common.Db; import com.laconic.hongta.petty.model.PettyCash;
import java.sql.ResultSet; import java.sql.SQLException; import org.springframework.jdbc.core.RowMapper;
public final class PettyCashRowMapper implements RowMapper<PettyCash> {
    public static final PettyCashRowMapper INSTANCE = new PettyCashRowMapper(); private PettyCashRowMapper() {}
    public PettyCash mapRow(ResultSet rs, int n) throws SQLException { return new PettyCash(rs.getLong("PETTY_ID"), Db.lng(rs,"LINK_ID"), Db.str(rs,"REQ_NO"), Db.str(rs,"DEPT_CODE"), Db.num(rs,"AMOUNT"), Db.str(rs,"PURPOSE"), Db.str(rs,"STATUS_CODE"), Db.str(rs,"REQUESTER_EMAIL"), Db.str(rs,"APPROVED_BY"), Db.str(rs,"PAID_BY"), Db.str(rs,"SLIP_URL"), Db.str(rs,"EXPRESS_NO"), Db.str(rs,"CLEAR_NOTE"), Db.getTime(rs,"CREATED_AT")); }
}
