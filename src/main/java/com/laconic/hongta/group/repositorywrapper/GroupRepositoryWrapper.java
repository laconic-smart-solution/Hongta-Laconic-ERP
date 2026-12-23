package com.laconic.hongta.group.repositorywrapper;

import com.laconic.hongta.common.PageResult;
import com.laconic.hongta.common.SqlPage;
import com.laconic.hongta.group.model.CustomerGroup;
import com.laconic.hongta.group.repository.GroupRepository;
import com.laconic.hongta.group.rowmapper.CustomerGroupRowMapper;
import java.util.List;
import java.util.Optional;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class GroupRepositoryWrapper implements GroupRepository {

    private static final String SEARCH = """
            SELECT CUSTOMER_GROUP_ID, CUSTOMER_GROUP_CODE, CUSTOMER_GROUP_NAME, DESCRIPTION, COMPANY_ID
              FROM MOD_CUSTOMER_GROUP
             WHERE (:q IS NULL OR UPPER(NVL(CUSTOMER_GROUP_CODE,' ')) LIKE '%' || UPPER(:q) || '%'
                    OR UPPER(NVL(CUSTOMER_GROUP_NAME,' ')) LIKE '%' || UPPER(:q) || '%')
            """;

    private static final String FIND = SEARCH + " AND CUSTOMER_GROUP_ID = :groupId";

    private static final String INSERT = """
            INSERT INTO MOD_CUSTOMER_GROUP (CUSTOMER_GROUP_ID, CUSTOMER_GROUP_CODE, CUSTOMER_GROUP_NAME, DESCRIPTION)
            VALUES (:groupId, :code, :name, :description)
            """;

    private static final String UPDATE = """
            UPDATE MOD_CUSTOMER_GROUP
               SET CUSTOMER_GROUP_CODE = :code, CUSTOMER_GROUP_NAME = :name, DESCRIPTION = :description
             WHERE CUSTOMER_GROUP_ID = :groupId
            """;

    private static final String NEXT_ID = "SELECT MOD_CUSTOMER_GROUP_SEQ.NEXTVAL FROM DUAL";

    private final NamedParameterJdbcTemplate jdbc;

    public GroupRepositoryWrapper(NamedParameterJdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    public PageResult<CustomerGroup> search(String query, int page, int size) {
        int safePage = SqlPage.page(page);
        int safeSize = SqlPage.size(size);
        MapSqlParameterSource params = new MapSqlParameterSource("q", query);
        Long total = jdbc.queryForObject(SqlPage.count(SEARCH), params, Long.class);
        params.addValue("startRow", SqlPage.start(safePage, safeSize));
        params.addValue("endRow", SqlPage.end(safePage, safeSize));
        List<CustomerGroup> items = jdbc.query(SqlPage.wrap(SEARCH, "CUSTOMER_GROUP_CODE, CUSTOMER_GROUP_ID"), params, CustomerGroupRowMapper.INSTANCE);
        return new PageResult<>(items, total == null ? 0 : total, safePage, safeSize);
    }

    @Override
    public Optional<CustomerGroup> findById(long groupId) {
        String sql = """
                SELECT CUSTOMER_GROUP_ID, CUSTOMER_GROUP_CODE, CUSTOMER_GROUP_NAME, DESCRIPTION, COMPANY_ID
                  FROM MOD_CUSTOMER_GROUP
                 WHERE CUSTOMER_GROUP_ID = :groupId
                """;
        return jdbc.query(sql, new MapSqlParameterSource("groupId", groupId), CustomerGroupRowMapper.INSTANCE).stream().findFirst();
    }

    @Override
    public long insert(String code, String name, String description) {
        Long id = jdbc.queryForObject(NEXT_ID, new MapSqlParameterSource(), Long.class);
        jdbc.update(INSERT, new MapSqlParameterSource().addValue("groupId", id).addValue("code", code).addValue("name", name).addValue("description", description));
        return id;
    }

    @Override
    public void update(long groupId, String code, String name, String description) {
        jdbc.update(UPDATE, new MapSqlParameterSource().addValue("groupId", groupId).addValue("code", code).addValue("name", name).addValue("description", description));
    }
}
