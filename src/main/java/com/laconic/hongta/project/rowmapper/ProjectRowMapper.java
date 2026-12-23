package com.laconic.hongta.project.rowmapper;

import com.laconic.hongta.common.Db;
import com.laconic.hongta.project.model.Project;
import java.sql.ResultSet;
import java.sql.SQLException;
import org.springframework.jdbc.core.RowMapper;

public final class ProjectRowMapper implements RowMapper<Project> {
    public static final ProjectRowMapper INSTANCE = new ProjectRowMapper();
    private ProjectRowMapper() {}

    @Override
    public Project mapRow(ResultSet rs, int rowNum) throws SQLException {
        return new Project(
                rs.getLong("PROJECT_ID"),
                Db.lng(rs, "ORDER_ID"),
                Db.str(rs, "EO_NO"),
                Db.str(rs, "ORDER_TYPE"),
                Db.lng(rs, "CUSTOMER_ID"),
                Db.str(rs, "CUSTOMER_CODE"),
                Db.str(rs, "CUSTOMER_NAME"),
                Db.str(rs, "QUOTATION_REF_NO"),
                Db.str(rs, "INVOICE_NO"),
                Db.str(rs, "BILLING_NO"),
                Db.str(rs, "PAYMENT_CODE"),
                Db.str(rs, "SR_NO"),
                Db.str(rs, "AI_NO"),
                Db.str(rs, "CAPEX_NO"),
                Db.str(rs, "GR_NO"),
                Db.str(rs, "PO_NO"),
                Db.str(rs, "CLOSE_STATUS"),
                Db.getDate(rs, "CLOSE_DATE"),
                Db.str(rs, "CLOSE_BY"),
                Db.num(rs, "BALANCE_AMOUNT"),
                Db.num(rs, "AMOUNT"),
                Db.num(rs, "VAT_AMOUNT"),
                Db.num(rs, "WHT_AMOUNT"),
                Db.num(rs, "NET_AMOUNT"),
                Db.str(rs, "CURRENT_STAGE"),
                Db.str(rs, "PROJECT_STATUS"),
                Db.str(rs, "ISSUE_FLAG"),
                Db.str(rs, "ISSUE_NOTE"),
                Db.str(rs, "PIN_FLAG"),
                Db.str(rs, "PIN_NOTE"),
                Db.str(rs, "OWNER_EMAIL"),
                Db.str(rs, "OWNER_NAME"),
                Db.getDate(rs, "SO_DATE"),
                Db.getDate(rs, "IV_DATE"),
                Db.str(rs, "INSTALL_STATUS"),
                Db.getDate(rs, "INSTALL_DATE"),
                Db.str(rs, "NEED_SITE_VISIT"),
                Db.str(rs, "PO_NEEDED"),
                Db.str(rs, "AI_NEEDED"),
                Db.str(rs, "STEP_NEEDED"),
                Db.str(rs, "CM_NEEDED"),
                Db.str(rs, "CAPEX_NEEDED"),
                Db.str(rs, "GR_NEEDED"),
                Db.str(rs, "BILLING_NEEDED"),
                Db.str(rs, "SR_NEEDED"),
                Db.str(rs, "DR_NEEDED"),
                Db.str(rs, "SF_NEEDED"),
                Db.str(rs, "SX_NEEDED"),
                Db.str(rs, "CANCEL_STATUS"),
                Db.str(rs, "DELETED_FLAG"),
                Db.str(rs, "REMARK"),
                Db.getTime(rs, "CREATED_AT"),
                Db.str(rs, "CREATED_BY"),
                Db.getTime(rs, "UPDATED_AT"),
                Db.str(rs, "UPDATED_BY"));
    }
}
