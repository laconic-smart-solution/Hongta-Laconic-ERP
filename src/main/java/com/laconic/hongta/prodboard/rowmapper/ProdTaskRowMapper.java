package com.laconic.hongta.prodboard.rowmapper;
import com.laconic.hongta.common.Db; import com.laconic.hongta.prodboard.model.ProdTask;
import java.sql.ResultSet; import java.sql.SQLException; import org.springframework.jdbc.core.RowMapper;
public final class ProdTaskRowMapper implements RowMapper<ProdTask> {
    public static final ProdTaskRowMapper INSTANCE = new ProdTaskRowMapper(); private ProdTaskRowMapper() {}
    public ProdTask mapRow(ResultSet rs, int n) throws SQLException { return new ProdTask(rs.getLong("TASK_ID"), Db.lng(rs,"PROJECT_ID"), Db.lng(rs,"PRODUCT_ID"), Db.str(rs,"STEP_KEY"), Db.str(rs,"STEP_LABEL"), Db.str(rs,"DEPT_NAME"), Db.str(rs,"STATUS_CODE"), Db.str(rs,"ASSIGNEE_NAME"), Db.getTime(rs,"STARTED_AT"), Db.str(rs,"STARTED_BY"), Db.getTime(rs,"FINISHED_AT"), Db.str(rs,"FINISHED_BY"), Db.integer(rs,"SORT_NO")); }
}
