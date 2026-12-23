package com.laconic.hongta.product.rowmapper;
import com.laconic.hongta.common.Db; import com.laconic.hongta.product.model.ProductStep;
import java.sql.ResultSet; import java.sql.SQLException; import org.springframework.jdbc.core.RowMapper;
public final class ProductStepRowMapper implements RowMapper<ProductStep> {
    public static final ProductStepRowMapper INSTANCE = new ProductStepRowMapper(); private ProductStepRowMapper() {}
    public ProductStep mapRow(ResultSet rs, int n) throws SQLException { return new ProductStep(rs.getLong("STEP_ID"), rs.getLong("PRODUCT_ID"), Db.str(rs,"STEP_KEY"), Db.str(rs,"STEP_LABEL"), Db.str(rs,"DEPT_NAME"), Db.integer(rs,"SORT_NO"), Db.str(rs,"CUSTOM_FLAG")); }
}
