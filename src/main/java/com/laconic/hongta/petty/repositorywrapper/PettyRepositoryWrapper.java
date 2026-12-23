package com.laconic.hongta.petty.repositorywrapper;
import com.laconic.hongta.common.PageResult; import com.laconic.hongta.common.SqlPage; import com.laconic.hongta.petty.model.PettyCash; import com.laconic.hongta.petty.repository.PettyRepository; import com.laconic.hongta.petty.rowmapper.PettyCashRowMapper;
import java.util.Optional; import org.springframework.jdbc.core.namedparam.*; import org.springframework.stereotype.Repository;
@Repository public class PettyRepositoryWrapper implements PettyRepository {
    private static final String SEARCH = "SELECT PETTY_ID, LINK_ID, REQ_NO, DEPT_CODE, AMOUNT, PURPOSE, STATUS_CODE, REQUESTER_EMAIL, APPROVED_BY, PAID_BY, SLIP_URL, EXPRESS_NO, CLEAR_NOTE, CREATED_AT FROM HT_PETTY_CASH WHERE (:q IS NULL OR UPPER(NVL(PURPOSE,' ')) LIKE '%' || UPPER(:q) || '%' OR UPPER(NVL(REQ_NO,' ')) LIKE '%' || UPPER(:q) || '%') AND (:requester IS NULL OR LOWER(REQUESTER_EMAIL) = LOWER(:requester))";
    private final NamedParameterJdbcTemplate jdbc; public PettyRepositoryWrapper(NamedParameterJdbcTemplate jdbc) { this.jdbc = jdbc; }
    public PageResult<PettyCash> search(String query, String requester, int page, int size) {
        int p = SqlPage.page(page), s = SqlPage.size(size); var params = new MapSqlParameterSource().addValue("q", query).addValue("requester", requester);
        Long total = jdbc.queryForObject(SqlPage.count(SEARCH), params, Long.class); params.addValue("startRow", SqlPage.start(p,s)).addValue("endRow", SqlPage.end(p,s));
        return new PageResult<>(jdbc.query(SqlPage.wrap(SEARCH, "PETTY_ID DESC"), params, PettyCashRowMapper.INSTANCE), total == null ? 0 : total, p, s);
    }
    public Optional<PettyCash> find(long id) { return jdbc.query("SELECT PETTY_ID, LINK_ID, REQ_NO, DEPT_CODE, AMOUNT, PURPOSE, STATUS_CODE, REQUESTER_EMAIL, APPROVED_BY, PAID_BY, SLIP_URL, EXPRESS_NO, CLEAR_NOTE, CREATED_AT FROM HT_PETTY_CASH WHERE PETTY_ID = :id", new MapSqlParameterSource("id", id), PettyCashRowMapper.INSTANCE).stream().findFirst(); }
    public long insert(PettyCash row) {
        Long id = jdbc.queryForObject("SELECT HT_PETTY_CASH_SEQ.NEXTVAL FROM DUAL", new MapSqlParameterSource(), Long.class);
        jdbc.update("INSERT INTO HT_PETTY_CASH (PETTY_ID, LINK_ID, REQ_NO, DEPT_CODE, AMOUNT, PURPOSE, STATUS_CODE, REQUESTER_EMAIL, CREATED_AT, UPDATED_AT) VALUES (:id, :linkId, :reqNo, :deptCode, :amount, :purpose, 'REQUESTED', :requester, SYSDATE, SYSDATE)",
            new MapSqlParameterSource().addValue("id", id).addValue("linkId", row.linkId()).addValue("reqNo", "PC" + id).addValue("deptCode", row.deptCode()).addValue("amount", row.amount()).addValue("purpose", row.purpose()).addValue("requester", row.requesterEmail()));
        return id;
    }
    public void updateStatus(long id, String status, String column, String actor) {
        String sql = switch (column) {
            case "APPROVED_BY" -> "UPDATE HT_PETTY_CASH SET STATUS_CODE = :status, APPROVED_BY = :actor, UPDATED_AT = SYSDATE WHERE PETTY_ID = :id";
            case "PAID_BY" -> "UPDATE HT_PETTY_CASH SET STATUS_CODE = :status, PAID_BY = :actor, UPDATED_AT = SYSDATE WHERE PETTY_ID = :id";
            default -> "UPDATE HT_PETTY_CASH SET STATUS_CODE = :status, UPDATED_AT = SYSDATE WHERE PETTY_ID = :id";
        };
        jdbc.update(sql, new MapSqlParameterSource().addValue("id", id).addValue("status", status).addValue("actor", actor).addValue("note", actor));
    }
    public void setSlip(long id, String slipUrl) { jdbc.update("UPDATE HT_PETTY_CASH SET SLIP_URL = :slipUrl, UPDATED_AT = SYSDATE WHERE PETTY_ID = :id", new MapSqlParameterSource().addValue("id", id).addValue("slipUrl", slipUrl)); }
    public void setExpress(long id, String expressNo) { jdbc.update("UPDATE HT_PETTY_CASH SET EXPRESS_NO = :expressNo, UPDATED_AT = SYSDATE WHERE PETTY_ID = :id", new MapSqlParameterSource().addValue("id", id).addValue("expressNo", expressNo)); }
    public void setClear(long id, String note, String actor) { jdbc.update("UPDATE HT_PETTY_CASH SET STATUS_CODE = 'CLEARED', CLEAR_NOTE = :note, UPDATED_AT = SYSDATE WHERE PETTY_ID = :id", new MapSqlParameterSource().addValue("id", id).addValue("note", note)); }
}
