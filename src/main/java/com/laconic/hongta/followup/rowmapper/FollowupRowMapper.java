package com.laconic.hongta.followup.rowmapper;

import com.laconic.hongta.common.Db;
import com.laconic.hongta.followup.model.Followup;
import java.sql.ResultSet;
import java.sql.SQLException;
import org.springframework.jdbc.core.RowMapper;

public final class FollowupRowMapper implements RowMapper<Followup> {

    public static final FollowupRowMapper INSTANCE = new FollowupRowMapper();

    private FollowupRowMapper() {
    }

    @Override
    public Followup mapRow(ResultSet rs, int rowNum) throws SQLException {
        return new Followup(
                Db.lng(rs, "FOLLOWUP_ID"), Db.lng(rs, "PROJECT_ID"), Db.str(rs, "DOC_NO"), Db.str(rs, "TITLE"), Db.str(rs, "STATUS_CODE"), Db.str(rs, "ASSIGNEE_NAME"), Db.getDate(rs, "DUE_DATE"), Db.str(rs, "NOTE"), Db.getTime(rs, "CREATED_AT"), Db.str(rs, "CREATED_BY"));
    }
}
