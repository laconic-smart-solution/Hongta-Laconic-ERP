package com.laconic.hongta.prodboard.repositorywrapper;
import com.laconic.hongta.prodboard.model.ProdTask; import com.laconic.hongta.prodboard.repository.ProdBoardRepository; import com.laconic.hongta.prodboard.rowmapper.ProdTaskRowMapper;
import java.util.List; import java.util.Optional; import org.springframework.jdbc.core.namedparam.*; import org.springframework.stereotype.Repository;
@Repository public class ProdBoardRepositoryWrapper implements ProdBoardRepository {
    private static final String BASE = "SELECT TASK_ID, PROJECT_ID, PRODUCT_ID, STEP_KEY, STEP_LABEL, DEPT_NAME, STATUS_CODE, ASSIGNEE_NAME, STARTED_AT, STARTED_BY, FINISHED_AT, FINISHED_BY, SORT_NO FROM HT_PROD_TASK WHERE (:status IS NULL OR STATUS_CODE = :status)";
    private final NamedParameterJdbcTemplate jdbc; public ProdBoardRepositoryWrapper(NamedParameterJdbcTemplate jdbc) { this.jdbc = jdbc; }
    public List<ProdTask> list(String status) { return jdbc.query(BASE + " ORDER BY SORT_NO, TASK_ID", new MapSqlParameterSource("status", status), ProdTaskRowMapper.INSTANCE); }
    public Optional<ProdTask> find(long id) { return jdbc.query(BASE + " AND TASK_ID = :id", new MapSqlParameterSource().addValue("status", null).addValue("id", id), ProdTaskRowMapper.INSTANCE).stream().findFirst(); }
    public void insertFromProduct(long projectId, long productId) {
        jdbc.update("INSERT INTO HT_PROD_TASK (TASK_ID, PROJECT_ID, PRODUCT_ID, STEP_KEY, STEP_LABEL, DEPT_NAME, STATUS_CODE, SORT_NO) SELECT HT_PROD_TASK_SEQ.NEXTVAL, :projectId, PRODUCT_ID, STEP_KEY, STEP_LABEL, DEPT_NAME, 'WAITING', SORT_NO FROM HT_PRODUCT_STEP WHERE PRODUCT_ID = :productId", new MapSqlParameterSource().addValue("projectId", projectId).addValue("productId", productId));
    }
    public void start(long id, String actor) { jdbc.update("UPDATE HT_PROD_TASK SET STATUS_CODE = 'RUNNING', STARTED_AT = SYSDATE, STARTED_BY = :actor, ASSIGNEE_NAME = :actor WHERE TASK_ID = :id", new MapSqlParameterSource().addValue("id", id).addValue("actor", actor)); }
    public void finish(long id, String actor) { jdbc.update("UPDATE HT_PROD_TASK SET STATUS_CODE = 'DONE', FINISHED_AT = SYSDATE, FINISHED_BY = :actor WHERE TASK_ID = :id", new MapSqlParameterSource().addValue("id", id).addValue("actor", actor)); }
    public long addShot(Long projectId, Integer stepIndex, String fileUrl, String actor) {
        Long id = jdbc.queryForObject("SELECT HT_OS_SHOT_SEQ.NEXTVAL FROM DUAL", new MapSqlParameterSource(), Long.class);
        jdbc.update("INSERT INTO HT_OS_SHOT (SHOT_ID, PROJECT_ID, STEP_INDEX, FILE_URL, CREATED_BY, CREATED_AT) VALUES (:id, :projectId, :stepIndex, :fileUrl, :actor, SYSDATE)", new MapSqlParameterSource().addValue("id", id).addValue("projectId", projectId).addValue("stepIndex", stepIndex).addValue("fileUrl", fileUrl).addValue("actor", actor));
        return id;
    }
}
