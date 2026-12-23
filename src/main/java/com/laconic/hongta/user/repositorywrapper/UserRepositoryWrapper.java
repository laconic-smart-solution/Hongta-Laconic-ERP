package com.laconic.hongta.user.repositorywrapper;

import com.laconic.hongta.auth.model.AppUser;
import com.laconic.hongta.auth.repository.AuthRepository;
import com.laconic.hongta.auth.rowmapper.AppUserRowMapper;
import com.laconic.hongta.common.PageResult;
import com.laconic.hongta.common.SqlPage;
import com.laconic.hongta.user.model.UserDraft;
import com.laconic.hongta.user.repository.UserRepository;
import java.util.List;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class UserRepositoryWrapper implements UserRepository {

    private static final String SEARCH = """
            SELECT USER_ID, EMAIL, PASSWORD_HASH, DISPLAY_NAME, DEPARTMENT, EXTRA_DEPTS,
                   ROLE_CODE, POSITION_KEY, ACTIVE_FLAG, PAUL_FLAG
              FROM HT_APP_USER
             WHERE (:q IS NULL OR LOWER(EMAIL) LIKE '%' || LOWER(:q) || '%'
                    OR LOWER(DISPLAY_NAME) LIKE '%' || LOWER(:q) || '%')
            """;

    private static final String INSERT = """
            INSERT INTO HT_APP_USER (USER_ID, EMAIL, PASSWORD_HASH, DISPLAY_NAME, DEPARTMENT, EXTRA_DEPTS,
                ROLE_CODE, POSITION_KEY, ACTIVE_FLAG, PAUL_FLAG, CREATED_AT, UPDATED_AT)
            VALUES (:userId, :email, :passwordHash, :displayName, :department, :extraDepts,
                :roleCode, :positionKey, :activeFlag, :paulFlag, SYSDATE, SYSDATE)
            """;

    private static final String UPDATE = """
            UPDATE HT_APP_USER
               SET EMAIL = :email, DISPLAY_NAME = :displayName, DEPARTMENT = :department,
                   EXTRA_DEPTS = :extraDepts, ROLE_CODE = :roleCode, POSITION_KEY = :positionKey,
                   ACTIVE_FLAG = :activeFlag, PAUL_FLAG = :paulFlag, UPDATED_AT = SYSDATE
             WHERE USER_ID = :userId
            """;

    private static final String PASSWORD = """
            UPDATE HT_APP_USER SET PASSWORD_HASH = :passwordHash, UPDATED_AT = SYSDATE WHERE USER_ID = :userId
            """;

    private static final String DELETE_PAGES = "DELETE FROM HT_USER_PAGE WHERE USER_ID = :userId";
    private static final String DELETE_CAPS = "DELETE FROM HT_USER_CAP WHERE USER_ID = :userId";
    private static final String INSERT_PAGE = """
            INSERT INTO HT_USER_PAGE (USER_PAGE_ID, USER_ID, PAGE_KEY)
            VALUES (HT_USER_PAGE_SEQ.NEXTVAL, :userId, :pageKey)
            """;
    private static final String INSERT_CAP = """
            INSERT INTO HT_USER_CAP (USER_CAP_ID, USER_ID, CAP_KEY)
            VALUES (HT_USER_CAP_SEQ.NEXTVAL, :userId, :capKey)
            """;
    private static final String EMAIL_TAKEN = """
            SELECT COUNT(*) FROM HT_APP_USER
             WHERE LOWER(EMAIL) = LOWER(:email)
               AND (:exceptUserId IS NULL OR USER_ID <> :exceptUserId)
            """;
    private static final String NEXT_ID = "SELECT HT_APP_USER_SEQ.NEXTVAL FROM DUAL";

    private final NamedParameterJdbcTemplate jdbc;
    private final AuthRepository authRepository;

    public UserRepositoryWrapper(NamedParameterJdbcTemplate jdbc, AuthRepository authRepository) {
        this.jdbc = jdbc;
        this.authRepository = authRepository;
    }

    @Override
    public PageResult<AppUser> search(String query, int page, int size) {
        int safePage = SqlPage.page(page);
        int safeSize = SqlPage.size(size);
        MapSqlParameterSource params = new MapSqlParameterSource("q", query);
        Long total = jdbc.queryForObject(SqlPage.count(SEARCH), params, Long.class);
        params.addValue("startRow", SqlPage.start(safePage, safeSize));
        params.addValue("endRow", SqlPage.end(safePage, safeSize));
        List<AppUser> rows = jdbc.query(SqlPage.wrap(SEARCH, "EMAIL"), params, AppUserRowMapper.INSTANCE);
        List<AppUser> loaded = rows.stream()
                .map(row -> authRepository.findById(row.userId()).orElse(row))
                .toList();
        return new PageResult<>(loaded, total == null ? 0 : total, safePage, safeSize);
    }

    @Override
    public long insert(UserDraft draft) {
        Long id = jdbc.queryForObject(NEXT_ID, new MapSqlParameterSource(), Long.class);
        jdbc.update(INSERT, draftParams(id, draft));
        return id;
    }

    @Override
    public void update(long userId, UserDraft draft) {
        jdbc.update(UPDATE, draftParams(userId, draft));
    }

    @Override
    public void updatePassword(long userId, String passwordHash) {
        jdbc.update(PASSWORD, new MapSqlParameterSource().addValue("userId", userId).addValue("passwordHash", passwordHash));
    }

    @Override
    public void replaceAccess(long userId, List<String> pages, List<String> caps) {
        MapSqlParameterSource id = new MapSqlParameterSource("userId", userId);
        jdbc.update(DELETE_PAGES, id);
        jdbc.update(DELETE_CAPS, id);
        for (String page : pages) {
            jdbc.update(INSERT_PAGE, new MapSqlParameterSource().addValue("userId", userId).addValue("pageKey", page));
        }
        for (String cap : caps) {
            jdbc.update(INSERT_CAP, new MapSqlParameterSource().addValue("userId", userId).addValue("capKey", cap));
        }
    }

    @Override
    public boolean emailTaken(String email, Long exceptUserId) {
        Integer count = jdbc.queryForObject(EMAIL_TAKEN,
                new MapSqlParameterSource().addValue("email", email).addValue("exceptUserId", exceptUserId),
                Integer.class);
        return count != null && count > 0;
    }

    private MapSqlParameterSource draftParams(Long userId, UserDraft draft) {
        return new MapSqlParameterSource()
                .addValue("userId", userId)
                .addValue("email", draft.email())
                .addValue("passwordHash", draft.passwordHash())
                .addValue("displayName", draft.displayName())
                .addValue("department", draft.department())
                .addValue("extraDepts", draft.extraDepts())
                .addValue("roleCode", draft.roleCode())
                .addValue("positionKey", draft.positionKey())
                .addValue("activeFlag", draft.activeFlag())
                .addValue("paulFlag", draft.paulFlag());
    }
}
