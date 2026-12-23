package com.laconic.hongta.project.rowmapper;

import com.laconic.hongta.common.Db;
import com.laconic.hongta.project.model.ProjectStage;
import java.sql.ResultSet;
import java.sql.SQLException;
import org.springframework.jdbc.core.RowMapper;

public final class ProjectStageRowMapper implements RowMapper<ProjectStage> {
    public static final ProjectStageRowMapper INSTANCE = new ProjectStageRowMapper();
    private ProjectStageRowMapper() {}

    @Override
    public ProjectStage mapRow(ResultSet rs, int rowNum) throws SQLException {
        return new ProjectStage(rs.getLong("STAGE_ID"), rs.getLong("PROJECT_ID"), Db.str(rs, "STAGE_CODE"),
                Db.str(rs, "STATUS_CODE"), Db.str(rs, "STATUS_NOTE"), Db.getTime(rs, "STARTED_AT"),
                Db.getTime(rs, "FINISHED_AT"), Db.str(rs, "ASSIGNEE_NAME"), Db.integer(rs, "SORT_NO"));
    }
}
