package com.laconic.hongta.installer.repositorywrapper;

        import com.laconic.hongta.common.PageResult;
        import com.laconic.hongta.common.SqlPage;
        import com.laconic.hongta.installer.model.Installer;
        import com.laconic.hongta.installer.repository.InstallerRepository;
        import com.laconic.hongta.installer.rowmapper.InstallerRowMapper;
        import java.util.List;
        import java.util.Optional;
        import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
        import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
        import org.springframework.stereotype.Repository;

        @Repository
        public class InstallerRepositoryWrapper implements InstallerRepository {

            private static final String SEARCH = """
                    SELECT INSTALLER_ID, INSTALLER_NAME, PHONE, LINE_ID, ZONE_NAME, FEE_AMOUNT, NOTES, ACTIVE_FLAG, CREATED_AT, CREATED_BY FROM HT_INSTALLER WHERE (:q IS NULL OR LOWER(NVL(INSTALLER_NAME,' ')) LIKE '%' || LOWER(:q) || '%' OR LOWER(NVL(PHONE,' ')) LIKE '%' || LOWER(:q) || '%')
                    """;

            private static final String INSERT = """
                    INSERT INTO HT_INSTALLER (INSTALLER_ID, INSTALLER_NAME, PHONE, LINE_ID, ZONE_NAME, FEE_AMOUNT, NOTES, ACTIVE_FLAG, CREATED_AT, CREATED_BY)
                    VALUES (:id, :installerName, :phone, :lineId, :zoneName, :feeAmount, :notes, :activeFlag, SYSDATE, :actor)
                    """;

            private static final String UPDATE = """
                    UPDATE HT_INSTALLER SET INSTALLER_NAME = :installerName, PHONE = :phone, LINE_ID = :lineId, ZONE_NAME = :zoneName, FEE_AMOUNT = :feeAmount, NOTES = :notes, ACTIVE_FLAG = :activeFlag WHERE INSTALLER_ID = :id
                    """;

            private static final String NEXT_ID = "SELECT HT_INSTALLER_SEQ.NEXTVAL FROM DUAL";

            private final NamedParameterJdbcTemplate jdbc;

            public InstallerRepositoryWrapper(NamedParameterJdbcTemplate jdbc) {
                this.jdbc = jdbc;
            }

            @Override
            public PageResult<Installer> search(String query, int page, int size) {
                int safePage = SqlPage.page(page);
                int safeSize = SqlPage.size(size);
                MapSqlParameterSource params = new MapSqlParameterSource("q", query);
                Long total = jdbc.queryForObject(SqlPage.count(SEARCH), params, Long.class);
                params.addValue("startRow", SqlPage.start(safePage, safeSize));
                params.addValue("endRow", SqlPage.end(safePage, safeSize));
                List<Installer> items = jdbc.query(SqlPage.wrap(SEARCH, "INSTALLER_NAME"), params, InstallerRowMapper.INSTANCE);
                return new PageResult<>(items, total == null ? 0 : total, safePage, safeSize);
            }

            @Override
            public Optional<Installer> findById(long id) {
                String sql = SEARCH + " AND INSTALLER_ID = :id";
                return jdbc.query(sql, new MapSqlParameterSource().addValue("q", null).addValue("id", id), InstallerRowMapper.INSTANCE)
                        .stream().findFirst();
            }

            @Override
            public long insert(Installer row, String actor) {
                Long id = jdbc.queryForObject(NEXT_ID, new MapSqlParameterSource(), Long.class);
                jdbc.update(INSERT, params(id, row, actor));
                return id;
            }

            @Override
            public void update(long id, Installer row) {
                jdbc.update(UPDATE, params(id, row, null));
            }

            private MapSqlParameterSource params(Long id, Installer row, String actor) {
                return new MapSqlParameterSource()
                        .addValue("id", id)
                        .addValue("actor", actor)
                        .addValue("installerName", row.installerName())
.addValue("phone", row.phone())
.addValue("lineId", row.lineId())
.addValue("zoneName", row.zoneName())
.addValue("feeAmount", row.feeAmount())
.addValue("notes", row.notes())
.addValue("activeFlag", row.activeFlag());
            }
        }
