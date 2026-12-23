package com.laconic.hongta.kb.repositorywrapper;

        import com.laconic.hongta.common.PageResult;
        import com.laconic.hongta.common.SqlPage;
        import com.laconic.hongta.kb.model.Knowledge;
        import com.laconic.hongta.kb.repository.KnowledgeRepository;
        import com.laconic.hongta.kb.rowmapper.KnowledgeRowMapper;
        import java.util.List;
        import java.util.Optional;
        import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
        import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
        import org.springframework.stereotype.Repository;

        @Repository
        public class KnowledgeRepositoryWrapper implements KnowledgeRepository {

            private static final String SEARCH = """
                    SELECT KB_ID, CATEGORY_NAME, QUESTION, ANSWER, CREATED_AT, CREATED_BY FROM HT_PRODUCT_KB WHERE (:q IS NULL OR LOWER(NVL(QUESTION,' ')) LIKE '%' || LOWER(:q) || '%' OR LOWER(NVL(ANSWER,' ')) LIKE '%' || LOWER(:q) || '%' OR LOWER(NVL(CATEGORY_NAME,' ')) LIKE '%' || LOWER(:q) || '%')
                    """;

            private static final String INSERT = """
                    INSERT INTO HT_PRODUCT_KB (KB_ID, CATEGORY_NAME, QUESTION, ANSWER, CREATED_AT, CREATED_BY)
                    VALUES (:id, :categoryName, :question, :answer, SYSDATE, :actor)
                    """;

            private static final String UPDATE = """
                    UPDATE HT_PRODUCT_KB SET CATEGORY_NAME = :categoryName, QUESTION = :question, ANSWER = :answer WHERE KB_ID = :id
                    """;

            private static final String NEXT_ID = "SELECT HT_PRODUCT_KB_SEQ.NEXTVAL FROM DUAL";

            private final NamedParameterJdbcTemplate jdbc;

            public KnowledgeRepositoryWrapper(NamedParameterJdbcTemplate jdbc) {
                this.jdbc = jdbc;
            }

            @Override
            public PageResult<Knowledge> search(String query, int page, int size) {
                int safePage = SqlPage.page(page);
                int safeSize = SqlPage.size(size);
                MapSqlParameterSource params = new MapSqlParameterSource("q", query);
                Long total = jdbc.queryForObject(SqlPage.count(SEARCH), params, Long.class);
                params.addValue("startRow", SqlPage.start(safePage, safeSize));
                params.addValue("endRow", SqlPage.end(safePage, safeSize));
                List<Knowledge> items = jdbc.query(SqlPage.wrap(SEARCH, "QUESTION"), params, KnowledgeRowMapper.INSTANCE);
                return new PageResult<>(items, total == null ? 0 : total, safePage, safeSize);
            }

            @Override
            public Optional<Knowledge> findById(long id) {
                String sql = SEARCH + " AND KB_ID = :id";
                return jdbc.query(sql, new MapSqlParameterSource().addValue("q", null).addValue("id", id), KnowledgeRowMapper.INSTANCE)
                        .stream().findFirst();
            }

            @Override
            public long insert(Knowledge row, String actor) {
                Long id = jdbc.queryForObject(NEXT_ID, new MapSqlParameterSource(), Long.class);
                jdbc.update(INSERT, params(id, row, actor));
                return id;
            }

            @Override
            public void update(long id, Knowledge row) {
                jdbc.update(UPDATE, params(id, row, null));
            }

            private MapSqlParameterSource params(Long id, Knowledge row, String actor) {
                return new MapSqlParameterSource()
                        .addValue("id", id)
                        .addValue("actor", actor)
                        .addValue("categoryName", row.categoryName())
.addValue("question", row.question())
.addValue("answer", row.answer());
            }
        }
