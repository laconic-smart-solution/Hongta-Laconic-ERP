package com.laconic.hongta.installer.rowmapper;

import com.laconic.hongta.common.Db;
import com.laconic.hongta.installer.model.Installer;
import java.sql.ResultSet;
import java.sql.SQLException;
import org.springframework.jdbc.core.RowMapper;

public final class InstallerRowMapper implements RowMapper<Installer> {

    public static final InstallerRowMapper INSTANCE = new InstallerRowMapper();

    private InstallerRowMapper() {
    }

    @Override
    public Installer mapRow(ResultSet rs, int rowNum) throws SQLException {
        return new Installer(
                Db.lng(rs, "INSTALLER_ID"), Db.str(rs, "INSTALLER_NAME"), Db.str(rs, "PHONE"), Db.str(rs, "LINE_ID"), Db.str(rs, "ZONE_NAME"), Db.num(rs, "FEE_AMOUNT"), Db.str(rs, "NOTES"), Db.str(rs, "ACTIVE_FLAG"), Db.getTime(rs, "CREATED_AT"), Db.str(rs, "CREATED_BY"));
    }
}
