package com.laconic.hongta.support.rowmapper;

import com.laconic.hongta.common.Db;
import com.laconic.hongta.support.model.SupportTicket;
import java.sql.ResultSet;
import java.sql.SQLException;
import org.springframework.jdbc.core.RowMapper;

public final class SupportTicketRowMapper implements RowMapper<SupportTicket> {

    public static final SupportTicketRowMapper INSTANCE = new SupportTicketRowMapper();

    private SupportTicketRowMapper() {
    }

    @Override
    public SupportTicket mapRow(ResultSet rs, int rowNum) throws SQLException {
        return new SupportTicket(
                Db.lng(rs, "TICKET_ID"), Db.str(rs, "TITLE"), Db.str(rs, "BODY"), Db.str(rs, "STATUS_CODE"), Db.str(rs, "REPORTER_EMAIL"), Db.str(rs, "ASSIGNEE_EMAIL"), Db.str(rs, "REPLY_TEXT"));
    }
}
