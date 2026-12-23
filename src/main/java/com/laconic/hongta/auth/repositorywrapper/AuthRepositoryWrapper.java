package com.laconic.hongta.auth.repositorywrapper;

import com.laconic.hongta.auth.model.AppUser;
import com.laconic.hongta.auth.repository.AuthRepository;
import com.laconic.hongta.auth.rowmapper.AppUserRowMapper;
import java.util.LinkedHashSet;
import java.util.Optional;
import java.util.Set;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class AuthRepositoryWrapper implements AuthRepository {

    private static final String FIND_EMAIL = """
            SELECT USER_ID, EMAIL, PASSWORD_HASH, DISPLAY_NAME, DEPARTMENT, EXTRA_DEPTS,
                   ROLE_CODE, POSITION_KEY, ACTIVE_FLAG, PAUL_FLAG
              FROM HT_APP_USER
             WHERE LOWER(EMAIL) = LOWER(:email)
            """;

    private static final String FIND_ID = """
            SELECT USER_ID, EMAIL, PASSWORD_HASH, DISPLAY_NAME, DEPARTMENT, EXTRA_DEPTS,
                   ROLE_CODE, POSITION_KEY, ACTIVE_FLAG, PAUL_FLAG
              FROM HT_APP_USER
             WHERE USER_ID = :userId
            """;

    private static final String PAGES = "SELECT PAGE_KEY FROM HT_USER_PAGE WHERE USER_ID = :userId";
    private static final String CAPS = "SELECT CAP_KEY FROM HT_USER_CAP WHERE USER_ID = :userId";

    private final NamedParameterJdbcTemplate jdbc;

    public AuthRepositoryWrapper(NamedParameterJdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    public Optional<AppUser> findByEmail(String email) {
        return one(FIND_EMAIL, new MapSqlParameterSource("email", email));
    }

    @Override
    public Optional<AppUser> findById(long userId) {
        return one(FIND_ID, new MapSqlParameterSource("userId", userId));
    }

    private Optional<AppUser> one(String sql, MapSqlParameterSource params) {
        return jdbc.query(sql, params, AppUserRowMapper.INSTANCE).stream().findFirst().map(this::withAccess);
    }

    private AppUser withAccess(AppUser user) {
        MapSqlParameterSource params = new MapSqlParameterSource("userId", user.userId());
        Set<String> pages = new LinkedHashSet<>(jdbc.query(PAGES, params, (rs, n) -> rs.getString("PAGE_KEY")));
        Set<String> caps = new LinkedHashSet<>(jdbc.query(CAPS, params, (rs, n) -> rs.getString("CAP_KEY")));
        return new AppUser(user.userId(), user.email(), user.passwordHash(), user.displayName(),
                user.department(), user.extraDepts(), user.roleCode(), user.positionKey(),
                user.activeFlag(), user.paulFlag(), Set.copyOf(pages), Set.copyOf(caps));
    }
}
