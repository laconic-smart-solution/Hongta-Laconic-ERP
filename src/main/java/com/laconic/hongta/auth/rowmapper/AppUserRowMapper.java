package com.laconic.hongta.auth.rowmapper;

import com.laconic.hongta.auth.model.AppUser;
import com.laconic.hongta.common.Db;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.Set;
import org.springframework.jdbc.core.RowMapper;

public final class AppUserRowMapper implements RowMapper<AppUser> {

    public static final AppUserRowMapper INSTANCE = new AppUserRowMapper();

    private AppUserRowMapper() {
    }

    @Override
    public AppUser mapRow(ResultSet rs, int rowNum) throws SQLException {
        return new AppUser(
                Db.lng(rs, "USER_ID"),
                Db.str(rs, "EMAIL"),
                Db.str(rs, "PASSWORD_HASH"),
                Db.str(rs, "DISPLAY_NAME"),
                Db.str(rs, "DEPARTMENT"),
                Db.str(rs, "EXTRA_DEPTS"),
                Db.str(rs, "ROLE_CODE"),
                Db.str(rs, "POSITION_KEY"),
                Db.str(rs, "ACTIVE_FLAG"),
                Db.str(rs, "PAUL_FLAG"),
                Set.of(),
                Set.of());
    }
}
