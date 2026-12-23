package com.laconic.hongta.owner.rowmapper;
import com.laconic.hongta.common.Db; import com.laconic.hongta.owner.model.OrderOwner;
import java.sql.ResultSet; import java.sql.SQLException; import org.springframework.jdbc.core.RowMapper;
public final class OrderOwnerRowMapper implements RowMapper<OrderOwner> {
    public static final OrderOwnerRowMapper INSTANCE = new OrderOwnerRowMapper(); private OrderOwnerRowMapper() {}
    public OrderOwner mapRow(ResultSet rs, int n) throws SQLException { return new OrderOwner(rs.getLong("OWNER_ID"), rs.getLong("ORDER_ID"), Db.str(rs,"STAGE_CODE"), Db.lng(rs,"EMPLOYEE_ID"), Db.str(rs,"EMPLOYEE_NAME")); }
}
