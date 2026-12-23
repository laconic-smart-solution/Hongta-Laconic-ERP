package com.laconic.hongta.support.repositorywrapper;

        import com.laconic.hongta.common.PageResult;
        import com.laconic.hongta.common.SqlPage;
        import com.laconic.hongta.support.model.SupportTicket;
        import com.laconic.hongta.support.repository.SupportTicketRepository;
        import com.laconic.hongta.support.rowmapper.SupportTicketRowMapper;
        import java.util.List;
        import java.util.Optional;
        import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
        import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
        import org.springframework.stereotype.Repository;

        @Repository
        public class SupportTicketRepositoryWrapper implements SupportTicketRepository {

            private static final String SEARCH = """
                    SELECT TICKET_ID, TITLE, BODY, STATUS_CODE, REPORTER_EMAIL, ASSIGNEE_EMAIL, REPLY_TEXT FROM HT_SUPPORT_TICKET WHERE (:q IS NULL OR LOWER(NVL(TITLE,' ')) LIKE '%' || LOWER(:q) || '%' OR LOWER(NVL(BODY,' ')) LIKE '%' || LOWER(:q) || '%' OR LOWER(NVL(REPORTER_EMAIL,' ')) LIKE '%' || LOWER(:q) || '%')
                    """;

            private static final String INSERT = """
                    INSERT INTO HT_SUPPORT_TICKET (TICKET_ID, TITLE, BODY, STATUS_CODE, REPORTER_EMAIL, ASSIGNEE_EMAIL, REPLY_TEXT)
                    VALUES (:id, :title, :body, :statusCode, :reporterEmail, :assigneeEmail, :replyText)
                    """;

            private static final String UPDATE = """
                    UPDATE HT_SUPPORT_TICKET SET TITLE = :title, BODY = :body, STATUS_CODE = :statusCode, REPORTER_EMAIL = :reporterEmail, ASSIGNEE_EMAIL = :assigneeEmail, REPLY_TEXT = :replyText WHERE TICKET_ID = :id
                    """;

            private static final String NEXT_ID = "SELECT HT_SUPPORT_TICKET_SEQ.NEXTVAL FROM DUAL";

            private final NamedParameterJdbcTemplate jdbc;

            public SupportTicketRepositoryWrapper(NamedParameterJdbcTemplate jdbc) {
                this.jdbc = jdbc;
            }

            @Override
            public PageResult<SupportTicket> search(String query, int page, int size) {
                int safePage = SqlPage.page(page);
                int safeSize = SqlPage.size(size);
                MapSqlParameterSource params = new MapSqlParameterSource("q", query);
                Long total = jdbc.queryForObject(SqlPage.count(SEARCH), params, Long.class);
                params.addValue("startRow", SqlPage.start(safePage, safeSize));
                params.addValue("endRow", SqlPage.end(safePage, safeSize));
                List<SupportTicket> items = jdbc.query(SqlPage.wrap(SEARCH, "TITLE"), params, SupportTicketRowMapper.INSTANCE);
                return new PageResult<>(items, total == null ? 0 : total, safePage, safeSize);
            }

            @Override
            public Optional<SupportTicket> findById(long id) {
                String sql = SEARCH + " AND TICKET_ID = :id";
                return jdbc.query(sql, new MapSqlParameterSource().addValue("q", null).addValue("id", id), SupportTicketRowMapper.INSTANCE)
                        .stream().findFirst();
            }

            @Override
            public long insert(SupportTicket row, String actor) {
                Long id = jdbc.queryForObject(NEXT_ID, new MapSqlParameterSource(), Long.class);
                jdbc.update(INSERT, params(id, row, actor));
                return id;
            }

            @Override
            public void update(long id, SupportTicket row) {
                jdbc.update(UPDATE, params(id, row, null));
            }

            private MapSqlParameterSource params(Long id, SupportTicket row, String actor) {
                return new MapSqlParameterSource()
                        .addValue("id", id)
                        .addValue("actor", actor)
                        .addValue("title", row.title())
.addValue("body", row.body())
.addValue("statusCode", row.statusCode())
.addValue("reporterEmail", row.reporterEmail())
.addValue("assigneeEmail", row.assigneeEmail())
.addValue("replyText", row.replyText());
            }
        }
