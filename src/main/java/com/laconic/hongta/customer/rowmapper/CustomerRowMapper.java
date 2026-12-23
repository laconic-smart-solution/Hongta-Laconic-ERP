package com.laconic.hongta.customer.rowmapper;

import com.laconic.hongta.common.Db;
import com.laconic.hongta.customer.model.Customer;
import java.sql.ResultSet;
import java.sql.SQLException;
import org.springframework.jdbc.core.RowMapper;

public final class CustomerRowMapper implements RowMapper<Customer> {

    public static final CustomerRowMapper INSTANCE = new CustomerRowMapper();

    private CustomerRowMapper() {
    }

    @Override
    public Customer mapRow(ResultSet rs, int rowNum) throws SQLException {
        return new Customer(
                Db.lng(rs, "CUSTOMER_ID"),
                Db.str(rs, "CUSTOMER_CODE"),
                Db.str(rs, "CUSTOMER_NAME"),
                Db.str(rs, "TAX_NO"),
                Db.str(rs, "TEL_1"),
                Db.str(rs, "ADDRESS"),
                Db.str(rs, "STATUS"),
                Db.lng(rs, "CUSTOMER_GROUP_ID"),
                Db.str(rs, "GROUP_NAME"),
                Db.str(rs, "SITE_NAME"),
                Db.str(rs, "SITE_PHONE"),
                Db.str(rs, "CONTACT_PERSON"),
                Db.str(rs, "SALES_REP_ID"),
                Db.lng(rs, "PAYMENT_TERM_ID"),
                Db.str(rs, "PAYMENT_TERM_CODE"),
                Db.str(rs, "PAYMENT_TERM_NAME"),
                Db.integer(rs, "PAYMENT_DAYS"),
                Db.str(rs, "CAPEX_NEEDED_FLAG"),
                Db.str(rs, "GR_NEEDED_FLAG"));
    }
}
