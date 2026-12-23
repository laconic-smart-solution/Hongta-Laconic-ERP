package com.laconic.hongta.owner.repositorywrapper;
import com.laconic.hongta.owner.model.OrderOwner; import com.laconic.hongta.owner.repository.OwnerRepository; import com.laconic.hongta.owner.rowmapper.OrderOwnerRowMapper;
import java.util.List; import org.springframework.jdbc.core.namedparam.*; import org.springframework.stereotype.Repository;
@Repository public class OwnerRepositoryWrapper implements OwnerRepository {
    private static final String EXISTS = "SELECT COUNT(*) FROM OM_OE_ORDER WHERE ORDER_ID = :orderId";
    private static final String LIST = "SELECT OWNER_ID, ORDER_ID, STAGE_CODE, EMPLOYEE_ID, EMPLOYEE_NAME FROM HT_ORDER_OWNER WHERE ORDER_ID = :orderId ORDER BY STAGE_CODE";
    private static final String MERGE = "MERGE INTO HT_ORDER_OWNER o USING (SELECT :orderId ORDER_ID, :stageCode STAGE_CODE FROM DUAL) s ON (o.ORDER_ID = s.ORDER_ID AND o.STAGE_CODE = s.STAGE_CODE) WHEN MATCHED THEN UPDATE SET EMPLOYEE_ID = :employeeId, EMPLOYEE_NAME = :employeeName WHEN NOT MATCHED THEN INSERT (OWNER_ID, ORDER_ID, STAGE_CODE, EMPLOYEE_ID, EMPLOYEE_NAME) VALUES (HT_ORDER_OWNER_SEQ.NEXTVAL, :orderId, :stageCode, :employeeId, :employeeName)";
    private final NamedParameterJdbcTemplate jdbc; public OwnerRepositoryWrapper(NamedParameterJdbcTemplate jdbc) { this.jdbc = jdbc; }
    public boolean orderExists(long orderId) { Integer n = jdbc.queryForObject(EXISTS, new MapSqlParameterSource("orderId", orderId), Integer.class); return n != null && n > 0; }
    public List<OrderOwner> list(long orderId) { return jdbc.query(LIST, new MapSqlParameterSource("orderId", orderId), OrderOwnerRowMapper.INSTANCE); }
    public void upsert(long orderId, String stageCode, Long employeeId, String employeeName) { jdbc.update(MERGE, new MapSqlParameterSource().addValue("orderId", orderId).addValue("stageCode", stageCode).addValue("employeeId", employeeId).addValue("employeeName", employeeName)); }
}
