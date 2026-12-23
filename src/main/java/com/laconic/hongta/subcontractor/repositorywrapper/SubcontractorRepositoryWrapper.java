package com.laconic.hongta.subcontractor.repositorywrapper;

        import com.laconic.hongta.common.PageResult;
        import com.laconic.hongta.common.SqlPage;
        import com.laconic.hongta.subcontractor.model.Subcontractor;
        import com.laconic.hongta.subcontractor.repository.SubcontractorRepository;
        import com.laconic.hongta.subcontractor.rowmapper.SubcontractorRowMapper;
        import java.util.List;
        import java.util.Optional;
        import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
        import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
        import org.springframework.stereotype.Repository;

        @Repository
        public class SubcontractorRepositoryWrapper implements SubcontractorRepository {

            private static final String SEARCH = """
                    SELECT SUB_ID, SUB_NAME, PHONE, ZONE_NAME, NOTES, SOURCE_TEXT, ACTIVE_FLAG, CREATED_AT, CREATED_BY FROM HT_SUBCONTRACTOR WHERE (:q IS NULL OR LOWER(NVL(SUB_NAME,' ')) LIKE '%' || LOWER(:q) || '%' OR LOWER(NVL(PHONE,' ')) LIKE '%' || LOWER(:q) || '%')
                    """;

            private static final String INSERT = """
                    INSERT INTO HT_SUBCONTRACTOR (SUB_ID, SUB_NAME, PHONE, ZONE_NAME, NOTES, SOURCE_TEXT, ACTIVE_FLAG, CREATED_AT, CREATED_BY)
                    VALUES (:id, :subName, :phone, :zoneName, :notes, :sourceText, :activeFlag, SYSDATE, :actor)
                    """;

            private static final String UPDATE = """
                    UPDATE HT_SUBCONTRACTOR SET SUB_NAME = :subName, PHONE = :phone, ZONE_NAME = :zoneName, NOTES = :notes, SOURCE_TEXT = :sourceText, ACTIVE_FLAG = :activeFlag WHERE SUB_ID = :id
                    """;

            private static final String NEXT_ID = "SELECT HT_SUBCONTRACTOR_SEQ.NEXTVAL FROM DUAL";

            private final NamedParameterJdbcTemplate jdbc;

            public SubcontractorRepositoryWrapper(NamedParameterJdbcTemplate jdbc) {
                this.jdbc = jdbc;
            }

            @Override
            public PageResult<Subcontractor> search(String query, int page, int size) {
                int safePage = SqlPage.page(page);
                int safeSize = SqlPage.size(size);
                MapSqlParameterSource params = new MapSqlParameterSource("q", query);
                Long total = jdbc.queryForObject(SqlPage.count(SEARCH), params, Long.class);
                params.addValue("startRow", SqlPage.start(safePage, safeSize));
                params.addValue("endRow", SqlPage.end(safePage, safeSize));
                List<Subcontractor> items = jdbc.query(SqlPage.wrap(SEARCH, "SUB_NAME"), params, SubcontractorRowMapper.INSTANCE);
                return new PageResult<>(items, total == null ? 0 : total, safePage, safeSize);
            }

            @Override
            public Optional<Subcontractor> findById(long id) {
                String sql = SEARCH + " AND SUB_ID = :id";
                return jdbc.query(sql, new MapSqlParameterSource().addValue("q", null).addValue("id", id), SubcontractorRowMapper.INSTANCE)
                        .stream().findFirst();
            }

            @Override
            public long insert(Subcontractor row, String actor) {
                Long id = jdbc.queryForObject(NEXT_ID, new MapSqlParameterSource(), Long.class);
                jdbc.update(INSERT, params(id, row, actor));
                return id;
            }

            @Override
            public void update(long id, Subcontractor row) {
                jdbc.update(UPDATE, params(id, row, null));
            }

            private MapSqlParameterSource params(Long id, Subcontractor row, String actor) {
                return new MapSqlParameterSource()
                        .addValue("id", id)
                        .addValue("actor", actor)
                        .addValue("subName", row.subName())
.addValue("phone", row.phone())
.addValue("zoneName", row.zoneName())
.addValue("notes", row.notes())
.addValue("sourceText", row.sourceText())
.addValue("activeFlag", row.activeFlag());
            }
        }
