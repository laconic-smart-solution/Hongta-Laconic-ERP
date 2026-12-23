package com.laconic.hongta.group.rowmapper;

import com.laconic.hongta.common.Db;
import com.laconic.hongta.group.model.CustomerGroup;
import java.sql.ResultSet;
import java.sql.SQLException;
import org.springframework.jdbc.core.RowMapper;

public final class CustomerGroupRowMapper implements RowMapper<CustomerGroup> {

    public static final CustomerGroupRowMapper INSTANCE = new CustomerGroupRowMapper();

    private CustomerGroupRowMapper() {
    }

    @Override
    public CustomerGroup mapRow(ResultSet rs, int rowNum) throws SQLException {
        return new CustomerGroup(Db.lng(rs, "CUSTOMER_GROUP_ID"), Db.str(rs, "CUSTOMER_GROUP_CODE"),
                Db.str(rs, "CUSTOMER_GROUP_NAME"), Db.str(rs, "DESCRIPTION"), Db.lng(rs, "COMPANY_ID"));
    }
}
