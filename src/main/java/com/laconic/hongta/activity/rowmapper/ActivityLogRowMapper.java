package com.laconic.hongta.activity.rowmapper;

import com.laconic.hongta.activity.model.ActivityLog;
import com.laconic.hongta.common.Db;
import java.sql.ResultSet;
import java.sql.SQLException;
import org.springframework.jdbc.core.RowMapper;

public final class ActivityLogRowMapper implements RowMapper<ActivityLog> {

    public static final ActivityLogRowMapper INSTANCE = new ActivityLogRowMapper();

    private ActivityLogRowMapper() {
    }

    @Override
    public ActivityLog mapRow(ResultSet rs, int rowNum) throws SQLException {
        return new ActivityLog(Db.lng(rs, "LOG_ID"), Db.str(rs, "ACT_TYPE"), Db.str(rs, "ENTITY_TYPE"),
                Db.str(rs, "ENTITY_KEY"), Db.str(rs, "DETAIL"), Db.str(rs, "ACTOR_EMAIL"), Db.getTime(rs, "CREATED_AT"));
    }
}
