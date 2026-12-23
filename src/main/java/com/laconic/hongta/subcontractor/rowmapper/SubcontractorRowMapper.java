package com.laconic.hongta.subcontractor.rowmapper;

import com.laconic.hongta.common.Db;
import com.laconic.hongta.subcontractor.model.Subcontractor;
import java.sql.ResultSet;
import java.sql.SQLException;
import org.springframework.jdbc.core.RowMapper;

public final class SubcontractorRowMapper implements RowMapper<Subcontractor> {

    public static final SubcontractorRowMapper INSTANCE = new SubcontractorRowMapper();

    private SubcontractorRowMapper() {
    }

    @Override
    public Subcontractor mapRow(ResultSet rs, int rowNum) throws SQLException {
        return new Subcontractor(
                Db.lng(rs, "SUB_ID"), Db.str(rs, "SUB_NAME"), Db.str(rs, "PHONE"), Db.str(rs, "ZONE_NAME"), Db.str(rs, "NOTES"), Db.str(rs, "SOURCE_TEXT"), Db.str(rs, "ACTIVE_FLAG"), Db.getTime(rs, "CREATED_AT"), Db.str(rs, "CREATED_BY"));
    }
}
