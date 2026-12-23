package com.laconic.hongta.kb.rowmapper;

import com.laconic.hongta.common.Db;
import com.laconic.hongta.kb.model.Knowledge;
import java.sql.ResultSet;
import java.sql.SQLException;
import org.springframework.jdbc.core.RowMapper;

public final class KnowledgeRowMapper implements RowMapper<Knowledge> {

    public static final KnowledgeRowMapper INSTANCE = new KnowledgeRowMapper();

    private KnowledgeRowMapper() {
    }

    @Override
    public Knowledge mapRow(ResultSet rs, int rowNum) throws SQLException {
        return new Knowledge(
                Db.lng(rs, "KB_ID"), Db.str(rs, "CATEGORY_NAME"), Db.str(rs, "QUESTION"), Db.str(rs, "ANSWER"), Db.getTime(rs, "CREATED_AT"), Db.str(rs, "CREATED_BY"));
    }
}
