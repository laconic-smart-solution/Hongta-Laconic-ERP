package com.laconic.hongta.pricelist.rowmapper;

import com.laconic.hongta.common.Db;
import com.laconic.hongta.pricelist.model.PriceItem;
import java.sql.ResultSet;
import java.sql.SQLException;
import org.springframework.jdbc.core.RowMapper;

public final class PriceItemRowMapper implements RowMapper<PriceItem> {

    public static final PriceItemRowMapper INSTANCE = new PriceItemRowMapper();

    private PriceItemRowMapper() {
    }

    @Override
    public PriceItem mapRow(ResultSet rs, int rowNum) throws SQLException {
        return new PriceItem(
                Db.lng(rs, "PRICE_ID"), Db.str(rs, "BRAND_NAME"), Db.str(rs, "ITEM_NAME"), Db.str(rs, "SIZE_TEXT"), Db.num(rs, "SIGN_PRICE"), Db.num(rs, "INSTALL_PRICE"), Db.str(rs, "UNIT_NAME"), Db.str(rs, "NOTE"), Db.getTime(rs, "CREATED_AT"));
    }
}
