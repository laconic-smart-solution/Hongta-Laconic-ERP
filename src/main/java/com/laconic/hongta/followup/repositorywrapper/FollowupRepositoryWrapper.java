package com.laconic.hongta.followup.repositorywrapper;

        import com.laconic.hongta.common.PageResult;
        import com.laconic.hongta.common.SqlPage;
        import com.laconic.hongta.followup.model.Followup;
        import com.laconic.hongta.followup.repository.FollowupRepository;
        import com.laconic.hongta.followup.rowmapper.FollowupRowMapper;
        import java.util.List;
        import java.util.Optional;
        import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
        import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
        import org.springframework.stereotype.Repository;

        @Repository
        public class FollowupRepositoryWrapper implements FollowupRepository {

            private static final String SEARCH = """
                    SELECT FOLLOWUP_ID, PROJECT_ID, DOC_NO, TITLE, STATUS_CODE, ASSIGNEE_NAME, DUE_DATE, NOTE, CREATED_AT, CREATED_BY FROM HT_FOLLOWUP WHERE (:q IS NULL OR LOWER(NVL(TITLE,' ')) LIKE '%' || LOWER(:q) || '%' OR LOWER(NVL(DOC_NO,' ')) LIKE '%' || LOWER(:q) || '%' OR LOWER(NVL(ASSIGNEE_NAME,' ')) LIKE '%' || LOWER(:q) || '%')
                    """;

            private static final String INSERT = """
                    INSERT INTO HT_FOLLOWUP (FOLLOWUP_ID, PROJECT_ID, DOC_NO, TITLE, STATUS_CODE, ASSIGNEE_NAME, DUE_DATE, NOTE, CREATED_AT, CREATED_BY)
                    VALUES (:id, :projectId, :docNo, :title, :statusCode, :assigneeName, :dueDate, :note, SYSDATE, :actor)
                    """;

            private static final String UPDATE = """
                    UPDATE HT_FOLLOWUP SET PROJECT_ID = :projectId, DOC_NO = :docNo, TITLE = :title, STATUS_CODE = :statusCode, ASSIGNEE_NAME = :assigneeName, DUE_DATE = :dueDate, NOTE = :note WHERE FOLLOWUP_ID = :id
                    """;

            private static final String NEXT_ID = "SELECT HT_FOLLOWUP_SEQ.NEXTVAL FROM DUAL";

            private final NamedParameterJdbcTemplate jdbc;

            public FollowupRepositoryWrapper(NamedParameterJdbcTemplate jdbc) {
                this.jdbc = jdbc;
            }

            @Override
            public PageResult<Followup> search(String query, int page, int size) {
                int safePage = SqlPage.page(page);
                int safeSize = SqlPage.size(size);
                MapSqlParameterSource params = new MapSqlParameterSource("q", query);
                Long total = jdbc.queryForObject(SqlPage.count(SEARCH), params, Long.class);
                params.addValue("startRow", SqlPage.start(safePage, safeSize));
                params.addValue("endRow", SqlPage.end(safePage, safeSize));
                List<Followup> items = jdbc.query(SqlPage.wrap(SEARCH, "TITLE"), params, FollowupRowMapper.INSTANCE);
                return new PageResult<>(items, total == null ? 0 : total, safePage, safeSize);
            }

            @Override
            public Optional<Followup> findById(long id) {
                String sql = SEARCH + " AND FOLLOWUP_ID = :id";
                return jdbc.query(sql, new MapSqlParameterSource().addValue("q", null).addValue("id", id), FollowupRowMapper.INSTANCE)
                        .stream().findFirst();
            }

            @Override
            public long insert(Followup row, String actor) {
                Long id = jdbc.queryForObject(NEXT_ID, new MapSqlParameterSource(), Long.class);
                jdbc.update(INSERT, params(id, row, actor));
                return id;
            }

            @Override
            public void update(long id, Followup row) {
                jdbc.update(UPDATE, params(id, row, null));
            }

            private MapSqlParameterSource params(Long id, Followup row, String actor) {
                return new MapSqlParameterSource()
                        .addValue("id", id)
                        .addValue("actor", actor)
                        .addValue("projectId", row.projectId())
.addValue("docNo", row.docNo())
.addValue("title", row.title())
.addValue("statusCode", row.statusCode())
.addValue("assigneeName", row.assigneeName())
.addValue("dueDate", row.dueDate())
.addValue("note", row.note());
            }
        }
