package com.laconic.hongta.product.repositorywrapper;
import com.laconic.hongta.common.Db; import com.laconic.hongta.common.PageResult; import com.laconic.hongta.common.SqlPage; import com.laconic.hongta.product.model.Product; import com.laconic.hongta.product.model.ProductStep; import com.laconic.hongta.product.repository.ProductRepository; import com.laconic.hongta.product.rowmapper.ProductStepRowMapper;
import java.sql.ResultSet; import java.util.List; import java.util.Optional; import org.springframework.jdbc.core.namedparam.*; import org.springframework.stereotype.Repository;
@Repository public class ProductRepositoryWrapper implements ProductRepository {
    private static final String SEARCH = "SELECT PRODUCT_ID, PART_ID, PRODUCT_CODE, PRODUCT_NAME, MATCH_KEYS, CATEGORY_NAME, UNIT_NAME, PRICE, NOTES, ACTIVE_FLAG FROM HT_PRODUCT WHERE NVL(ACTIVE_FLAG,'Y') = 'Y' AND (:q IS NULL OR UPPER(PRODUCT_NAME) LIKE '%' || UPPER(:q) || '%' OR UPPER(NVL(PRODUCT_CODE,' ')) LIKE '%' || UPPER(:q) || '%')";
    private final NamedParameterJdbcTemplate jdbc; public ProductRepositoryWrapper(NamedParameterJdbcTemplate jdbc) { this.jdbc = jdbc; }
    private Product map(ResultSet rs) throws java.sql.SQLException { return new Product(rs.getLong("PRODUCT_ID"), Db.lng(rs,"PART_ID"), Db.str(rs,"PRODUCT_CODE"), Db.str(rs,"PRODUCT_NAME"), Db.str(rs,"MATCH_KEYS"), Db.str(rs,"CATEGORY_NAME"), Db.str(rs,"UNIT_NAME"), Db.num(rs,"PRICE"), Db.str(rs,"NOTES"), Db.str(rs,"ACTIVE_FLAG"), List.of()); }
    public PageResult<Product> search(String query, int page, int size) {
        int p = SqlPage.page(page), s = SqlPage.size(size); var params = new MapSqlParameterSource("q", query);
        Long total = jdbc.queryForObject(SqlPage.count(SEARCH), params, Long.class);
        params.addValue("startRow", SqlPage.start(p,s)).addValue("endRow", SqlPage.end(p,s));
        List<Product> items = jdbc.query(SqlPage.wrap(SEARCH, "PRODUCT_NAME"), params, (rs, n) -> map(rs));
        return new PageResult<>(items, total == null ? 0 : total, p, s);
    }
    public Optional<Product> find(long id) { return jdbc.query(SEARCH + " AND PRODUCT_ID = :id", new MapSqlParameterSource().addValue("q", null).addValue("id", id), (rs, n) -> map(rs)).stream().findFirst(); }
    public long insert(Product row, String actor) {
        Long id = jdbc.queryForObject("SELECT HT_PRODUCT_SEQ.NEXTVAL FROM DUAL", new MapSqlParameterSource(), Long.class);
        jdbc.update("INSERT INTO HT_PRODUCT (PRODUCT_ID, PART_ID, PRODUCT_CODE, PRODUCT_NAME, MATCH_KEYS, CATEGORY_NAME, UNIT_NAME, PRICE, NOTES, ACTIVE_FLAG, CREATED_AT, CREATED_BY) VALUES (:id,:partId,:productCode,:productName,:matchKeys,:categoryName,:unitName,:price,:notes,'Y',SYSDATE,:actor)",
            new MapSqlParameterSource().addValue("id", id).addValue("partId", row.partId()).addValue("productCode", row.productCode()).addValue("productName", row.productName()).addValue("matchKeys", row.matchKeys()).addValue("categoryName", row.categoryName()).addValue("unitName", row.unitName()).addValue("price", row.price()).addValue("notes", row.notes()).addValue("actor", actor));
        return id;
    }
    public void update(Product row) { jdbc.update("UPDATE HT_PRODUCT SET PART_ID=:partId, PRODUCT_CODE=:productCode, PRODUCT_NAME=:productName, MATCH_KEYS=:matchKeys, CATEGORY_NAME=:categoryName, UNIT_NAME=:unitName, PRICE=:price, NOTES=:notes WHERE PRODUCT_ID=:id", new MapSqlParameterSource().addValue("id", row.productId()).addValue("partId", row.partId()).addValue("productCode", row.productCode()).addValue("productName", row.productName()).addValue("matchKeys", row.matchKeys()).addValue("categoryName", row.categoryName()).addValue("unitName", row.unitName()).addValue("price", row.price()).addValue("notes", row.notes())); }
    public List<ProductStep> steps(long productId) { return jdbc.query("SELECT STEP_ID, PRODUCT_ID, STEP_KEY, STEP_LABEL, DEPT_NAME, SORT_NO, CUSTOM_FLAG FROM HT_PRODUCT_STEP WHERE PRODUCT_ID = :id ORDER BY SORT_NO, STEP_ID", new MapSqlParameterSource("id", productId), ProductStepRowMapper.INSTANCE); }
    public void replaceSteps(long productId, List<ProductStep> steps) {
        jdbc.update("DELETE FROM HT_PRODUCT_STEP WHERE PRODUCT_ID = :id", new MapSqlParameterSource("id", productId));
        for (ProductStep step : steps) jdbc.update("INSERT INTO HT_PRODUCT_STEP (STEP_ID, PRODUCT_ID, STEP_KEY, STEP_LABEL, DEPT_NAME, SORT_NO, CUSTOM_FLAG) VALUES (HT_PRODUCT_STEP_SEQ.NEXTVAL, :productId, :stepKey, :stepLabel, :deptName, :sortNo, :customFlag)", new MapSqlParameterSource().addValue("productId", productId).addValue("stepKey", step.stepKey()).addValue("stepLabel", step.stepLabel()).addValue("deptName", step.deptName()).addValue("sortNo", step.sortNo()).addValue("customFlag", step.customFlag()));
    }
}
