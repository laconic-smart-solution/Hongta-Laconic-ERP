package com.laconic.hongta.activity.repositorywrapper;

import com.laconic.hongta.activity.model.ActivityLog;
import com.laconic.hongta.activity.repository.ActivityRepository;
import com.laconic.hongta.activity.rowmapper.ActivityLogRowMapper;
import com.laconic.hongta.common.PageResult;
import com.laconic.hongta.common.SqlPage;
import java.util.List;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class ActivityRepositoryWrapper implements ActivityRepository {

    private static final String INSERT = """
            INSERT INTO HT_ACTIVITY_LOG (LOG_ID, ACT_TYPE, ENTITY_TYPE, ENTITY_KEY, DETAIL, ACTOR_EMAIL, CREATED_AT)
            VALUES (HT_ACTIVITY_LOG_SEQ.NEXTVAL, :actType, :entityType, :entityKey, :detail, :actorEmail, SYSDATE)
            """;

    private static final String SEARCH = """
            SELECT LOG_ID, ACT_TYPE, ENTITY_TYPE, ENTITY_KEY, DETAIL, ACTOR_EMAIL, CREATED_AT
              FROM HT_ACTIVITY_LOG
             WHERE (:q IS NULL OR LOWER(NVL(DETAIL,' ')) LIKE '%' || LOWER(:q) || '%'
                    OR LOWER(NVL(ENTITY_KEY,' ')) LIKE '%' || LOWER(:q) || '%'
                    OR LOWER(NVL(ACTOR_EMAIL,' ')) LIKE '%' || LOWER(:q) || '%')
            """;

    private final NamedParameterJdbcTemplate jdbc;

    public ActivityRepositoryWrapper(NamedParameterJdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    public void insert(String actType, String entityType, String entityKey, String detail, String actorEmail) {
        jdbc.update(INSERT, new MapSqlParameterSource()
                .addValue("actType", actType)
                .addValue("entityType", entityType)
                .addValue("entityKey", entityKey)
                .addValue("detail", detail)
                .addValue("actorEmail", actorEmail));
    }

    @Override
    public PageResult<ActivityLog> search(String query, int page, int size) {
        int safePage = SqlPage.page(page);
        int safeSize = SqlPage.size(size);
        MapSqlParameterSource params = new MapSqlParameterSource("q", query);
        Long total = jdbc.queryForObject(SqlPage.count(SEARCH), params, Long.class);
        params.addValue("startRow", SqlPage.start(safePage, safeSize));
        params.addValue("endRow", SqlPage.end(safePage, safeSize));
        List<ActivityLog> items = jdbc.query(SqlPage.wrap(SEARCH, "CREATED_AT DESC, LOG_ID DESC"), params, ActivityLogRowMapper.INSTANCE);
        return new PageResult<>(items, total == null ? 0 : total, safePage, safeSize);
    }
}
