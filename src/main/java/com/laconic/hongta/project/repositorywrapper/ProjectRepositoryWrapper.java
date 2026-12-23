package com.laconic.hongta.project.repositorywrapper;

import com.laconic.hongta.common.Db;
import com.laconic.hongta.common.PageResult;
import com.laconic.hongta.common.SqlPage;
import com.laconic.hongta.project.model.OutstandingRow;
import com.laconic.hongta.project.model.Project;
import com.laconic.hongta.project.model.ProjectStage;
import com.laconic.hongta.project.model.RrCounts;
import com.laconic.hongta.project.model.StageCount;
import com.laconic.hongta.project.model.WorkPathRow;
import com.laconic.hongta.project.repository.ProjectRepository;
import com.laconic.hongta.project.rowmapper.ProjectRowMapper;
import com.laconic.hongta.project.rowmapper.ProjectStageRowMapper;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.springframework.dao.DataAccessException;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class ProjectRepositoryWrapper implements ProjectRepository {

    private static final String SEARCH = "SELECT PROJECT_ID, ORDER_ID, EO_NO, ORDER_TYPE, CUSTOMER_ID, CUSTOMER_CODE, CUSTOMER_NAME, QUOTATION_REF_NO, INVOICE_NO, BILLING_NO, PAYMENT_CODE, SR_NO, AI_NO, CAPEX_NO, GR_NO, PO_NO, CLOSE_STATUS, CLOSE_DATE, CLOSE_BY, BALANCE_AMOUNT, AMOUNT, VAT_AMOUNT, WHT_AMOUNT, NET_AMOUNT, CURRENT_STAGE, PROJECT_STATUS, ISSUE_FLAG, ISSUE_NOTE, PIN_FLAG, PIN_NOTE, OWNER_EMAIL, OWNER_NAME, SO_DATE, IV_DATE, INSTALL_STATUS, INSTALL_DATE, NEED_SITE_VISIT, PO_NEEDED, AI_NEEDED, STEP_NEEDED, CM_NEEDED, CAPEX_NEEDED, GR_NEEDED, BILLING_NEEDED, SR_NEEDED, DR_NEEDED, SF_NEEDED, SX_NEEDED, CANCEL_STATUS, DELETED_FLAG, REMARK, CREATED_AT, CREATED_BY, UPDATED_AT, UPDATED_BY FROM HT_PROJECT WHERE NVL(DELETED_FLAG,'N') = 'N' AND (:q IS NULL OR UPPER(NVL(EO_NO,' ')) LIKE '%' || UPPER(:q) || '%' OR UPPER(NVL(CUSTOMER_NAME,' ')) LIKE '%' || UPPER(:q) || '%' OR UPPER(NVL(QUOTATION_REF_NO,' ')) LIKE '%' || UPPER(:q) || '%' OR UPPER(NVL(INVOICE_NO,' ')) LIKE '%' || UPPER(:q) || '%') AND (:stage IS NULL OR CURRENT_STAGE = :stage) AND (:orderType IS NULL OR ORDER_TYPE = :orderType) AND (:customerId IS NULL OR CUSTOMER_ID = :customerId) AND (:yearNo IS NULL OR EXTRACT(YEAR FROM NVL(SO_DATE, CREATED_AT)) = :yearNo) AND (:status IS NULL OR PROJECT_STATUS = :status) AND (:issueOnly IS NULL OR ISSUE_FLAG = 'Y')";
    private static final String INSERT = "INSERT INTO HT_PROJECT (PROJECT_ID, ORDER_ID, EO_NO, ORDER_TYPE, CUSTOMER_ID, CUSTOMER_CODE, CUSTOMER_NAME, QUOTATION_REF_NO, INVOICE_NO, BILLING_NO, PAYMENT_CODE, SR_NO, AI_NO, CAPEX_NO, GR_NO, PO_NO, CLOSE_STATUS, CLOSE_DATE, CLOSE_BY, BALANCE_AMOUNT, AMOUNT, VAT_AMOUNT, WHT_AMOUNT, NET_AMOUNT, CURRENT_STAGE, PROJECT_STATUS, ISSUE_FLAG, ISSUE_NOTE, PIN_FLAG, PIN_NOTE, OWNER_EMAIL, OWNER_NAME, SO_DATE, IV_DATE, INSTALL_STATUS, INSTALL_DATE, NEED_SITE_VISIT, PO_NEEDED, AI_NEEDED, STEP_NEEDED, CM_NEEDED, CAPEX_NEEDED, GR_NEEDED, BILLING_NEEDED, SR_NEEDED, DR_NEEDED, SF_NEEDED, SX_NEEDED, CANCEL_STATUS, REMARK, DELETED_FLAG, CREATED_AT, CREATED_BY, UPDATED_AT, UPDATED_BY) VALUES (:projectId, :orderId, :eoNo, :orderType, :customerId, :customerCode, :customerName, :quotationRefNo, :invoiceNo, :billingNo, :paymentCode, :srNo, :aiNo, :capexNo, :grNo, :poNo, :closeStatus, :closeDate, :closeBy, :balanceAmount, :amount, :vatAmount, :whtAmount, :netAmount, :currentStage, :projectStatus, :issueFlag, :issueNote, :pinFlag, :pinNote, :ownerEmail, :ownerName, :soDate, :ivDate, :installStatus, :installDate, :needSiteVisit, :poNeeded, :aiNeeded, :stepNeeded, :cmNeeded, :capexNeeded, :grNeeded, :billingNeeded, :srNeeded, :drNeeded, :sfNeeded, :sxNeeded, :cancelStatus, :remark, 'N', SYSDATE, :actor, SYSDATE, :actor)";
    private static final String UPDATE = "UPDATE HT_PROJECT SET ORDER_ID = :orderId, EO_NO = :eoNo, ORDER_TYPE = :orderType, CUSTOMER_ID = :customerId, CUSTOMER_CODE = :customerCode, CUSTOMER_NAME = :customerName, QUOTATION_REF_NO = :quotationRefNo, INVOICE_NO = :invoiceNo, BILLING_NO = :billingNo, PAYMENT_CODE = :paymentCode, SR_NO = :srNo, AI_NO = :aiNo, CAPEX_NO = :capexNo, GR_NO = :grNo, PO_NO = :poNo, CLOSE_STATUS = :closeStatus, CLOSE_DATE = :closeDate, CLOSE_BY = :closeBy, BALANCE_AMOUNT = :balanceAmount, AMOUNT = :amount, VAT_AMOUNT = :vatAmount, WHT_AMOUNT = :whtAmount, NET_AMOUNT = :netAmount, CURRENT_STAGE = :currentStage, PROJECT_STATUS = :projectStatus, ISSUE_FLAG = :issueFlag, ISSUE_NOTE = :issueNote, PIN_FLAG = :pinFlag, PIN_NOTE = :pinNote, OWNER_EMAIL = :ownerEmail, OWNER_NAME = :ownerName, SO_DATE = :soDate, IV_DATE = :ivDate, INSTALL_STATUS = :installStatus, INSTALL_DATE = :installDate, NEED_SITE_VISIT = :needSiteVisit, PO_NEEDED = :poNeeded, AI_NEEDED = :aiNeeded, STEP_NEEDED = :stepNeeded, CM_NEEDED = :cmNeeded, CAPEX_NEEDED = :capexNeeded, GR_NEEDED = :grNeeded, BILLING_NEEDED = :billingNeeded, SR_NEEDED = :srNeeded, DR_NEEDED = :drNeeded, SF_NEEDED = :sfNeeded, SX_NEEDED = :sxNeeded, CANCEL_STATUS = :cancelStatus, REMARK = :remark, UPDATED_AT = SYSDATE, UPDATED_BY = :actor WHERE PROJECT_ID = :projectId";
    private static final String NEXT_ID = "SELECT HT_PROJECT_SEQ.NEXTVAL FROM DUAL";
    private static final String STAGES = "SELECT STAGE_ID, PROJECT_ID, STAGE_CODE, STATUS_CODE, STATUS_NOTE, STARTED_AT, FINISHED_AT, ASSIGNEE_NAME, SORT_NO FROM HT_PROJECT_STAGE WHERE PROJECT_ID = :projectId ORDER BY SORT_NO, STAGE_ID";
    private static final String MERGE_STAGE = "MERGE INTO HT_PROJECT_STAGE s USING (SELECT :projectId PROJECT_ID, :stageCode STAGE_CODE FROM DUAL) x ON (s.PROJECT_ID = x.PROJECT_ID AND s.STAGE_CODE = x.STAGE_CODE) WHEN MATCHED THEN UPDATE SET STATUS_CODE = :statusCode, STATUS_NOTE = :statusNote, ASSIGNEE_NAME = :assignee, FINISHED_AT = CASE WHEN :statusCode = 'DONE' THEN SYSDATE ELSE s.FINISHED_AT END WHEN NOT MATCHED THEN INSERT (STAGE_ID, PROJECT_ID, STAGE_CODE, STATUS_CODE, STATUS_NOTE, STARTED_AT, ASSIGNEE_NAME, SORT_NO) VALUES (HT_PROJECT_STAGE_SEQ.NEXTVAL, :projectId, :stageCode, :statusCode, :statusNote, SYSDATE, :assignee, 1)";
    private static final String TOUCH_STAGE = "UPDATE HT_PROJECT SET CURRENT_STAGE = :stageCode, UPDATED_AT = SYSDATE, UPDATED_BY = :actor WHERE PROJECT_ID = :projectId";
    private static final String CLOSE = "UPDATE HT_PROJECT SET CLOSE_STATUS = :closeStatus, CLOSE_DATE = :closeDate, CLOSE_BY = :actor, UPDATED_AT = SYSDATE, UPDATED_BY = :actor WHERE PROJECT_ID = :projectId";
    private static final String CANCEL = "UPDATE HT_PROJECT SET CANCEL_STATUS = :cancelStatus, CURRENT_STAGE = 'CANCEL', UPDATED_AT = SYSDATE, UPDATED_BY = :actor WHERE PROJECT_ID = :projectId";
    private static final String PIN = "UPDATE HT_PROJECT SET PIN_FLAG = :pinFlag, PIN_NOTE = :pinNote, UPDATED_AT = SYSDATE, UPDATED_BY = :actor WHERE PROJECT_ID = :projectId";
    private static final String DELETE = "UPDATE HT_PROJECT SET DELETED_FLAG = 'Y', UPDATED_AT = SYSDATE, UPDATED_BY = :actor WHERE PROJECT_ID = :projectId";
    private static final String PIPELINE = "SELECT NVL(CURRENT_STAGE, 'QT') STAGE_CODE, COUNT(*) CNT FROM HT_PROJECT WHERE NVL(DELETED_FLAG,'N') = 'N' GROUP BY NVL(CURRENT_STAGE, 'QT')";
    private static final String OUTSTANDING = "SELECT CASE WHEN INVOICE_NO IS NULL THEN 'SO' WHEN BILLING_NO IS NULL THEN 'IV' ELSE 'BI' END BUCKET, NVL(CUSTOMER_NAME, '-') CUSTOMER_NAME, EXTRACT(YEAR FROM NVL(SO_DATE, CREATED_AT)) YR, SUM(NVL(BALANCE_AMOUNT, NVL(NET_AMOUNT, NVL(AMOUNT, 0)))) BALANCE, COUNT(*) JOBS FROM HT_PROJECT WHERE NVL(DELETED_FLAG,'N') = 'N' AND CLOSE_STATUS IS NULL AND (:yearNo IS NULL OR EXTRACT(YEAR FROM NVL(SO_DATE, CREATED_AT)) = :yearNo) AND (:customerId IS NULL OR CUSTOMER_ID = :customerId) GROUP BY CASE WHEN INVOICE_NO IS NULL THEN 'SO' WHEN BILLING_NO IS NULL THEN 'IV' ELSE 'BI' END, NVL(CUSTOMER_NAME, '-'), EXTRACT(YEAR FROM NVL(SO_DATE, CREATED_AT))";
    private static final String COMMISSION = "SELECT " + "PROJECT_ID, ORDER_ID, EO_NO, ORDER_TYPE, CUSTOMER_ID, CUSTOMER_CODE, CUSTOMER_NAME, QUOTATION_REF_NO, INVOICE_NO, BILLING_NO, PAYMENT_CODE, SR_NO, AI_NO, CAPEX_NO, GR_NO, PO_NO, CLOSE_STATUS, CLOSE_DATE, CLOSE_BY, BALANCE_AMOUNT, AMOUNT, VAT_AMOUNT, WHT_AMOUNT, NET_AMOUNT, CURRENT_STAGE, PROJECT_STATUS, ISSUE_FLAG, ISSUE_NOTE, PIN_FLAG, PIN_NOTE, OWNER_EMAIL, OWNER_NAME, SO_DATE, IV_DATE, INSTALL_STATUS, INSTALL_DATE, NEED_SITE_VISIT, PO_NEEDED, AI_NEEDED, STEP_NEEDED, CM_NEEDED, CAPEX_NEEDED, GR_NEEDED, BILLING_NEEDED, SR_NEEDED, DR_NEEDED, SF_NEEDED, SX_NEEDED, CANCEL_STATUS, DELETED_FLAG, REMARK, CREATED_AT, CREATED_BY, UPDATED_AT, UPDATED_BY" + " FROM HT_PROJECT WHERE NVL(DELETED_FLAG,'N') = 'N' AND SO_DATE BETWEEN :startDate AND :endDate AND (:ownerEmail IS NULL OR LOWER(OWNER_EMAIL) = LOWER(:ownerEmail))";
    private static final String CAPEX = "SELECT " + "PROJECT_ID, ORDER_ID, EO_NO, ORDER_TYPE, CUSTOMER_ID, CUSTOMER_CODE, CUSTOMER_NAME, QUOTATION_REF_NO, INVOICE_NO, BILLING_NO, PAYMENT_CODE, SR_NO, AI_NO, CAPEX_NO, GR_NO, PO_NO, CLOSE_STATUS, CLOSE_DATE, CLOSE_BY, BALANCE_AMOUNT, AMOUNT, VAT_AMOUNT, WHT_AMOUNT, NET_AMOUNT, CURRENT_STAGE, PROJECT_STATUS, ISSUE_FLAG, ISSUE_NOTE, PIN_FLAG, PIN_NOTE, OWNER_EMAIL, OWNER_NAME, SO_DATE, IV_DATE, INSTALL_STATUS, INSTALL_DATE, NEED_SITE_VISIT, PO_NEEDED, AI_NEEDED, STEP_NEEDED, CM_NEEDED, CAPEX_NEEDED, GR_NEEDED, BILLING_NEEDED, SR_NEEDED, DR_NEEDED, SF_NEEDED, SX_NEEDED, CANCEL_STATUS, DELETED_FLAG, REMARK, CREATED_AT, CREATED_BY, UPDATED_AT, UPDATED_BY" + " FROM HT_PROJECT WHERE NVL(DELETED_FLAG,'N') = 'N' AND (CAPEX_NEEDED = 'Y' OR GR_NEEDED = 'Y')";
    private static final String URGENT = "SELECT " + "PROJECT_ID, ORDER_ID, EO_NO, ORDER_TYPE, CUSTOMER_ID, CUSTOMER_CODE, CUSTOMER_NAME, QUOTATION_REF_NO, INVOICE_NO, BILLING_NO, PAYMENT_CODE, SR_NO, AI_NO, CAPEX_NO, GR_NO, PO_NO, CLOSE_STATUS, CLOSE_DATE, CLOSE_BY, BALANCE_AMOUNT, AMOUNT, VAT_AMOUNT, WHT_AMOUNT, NET_AMOUNT, CURRENT_STAGE, PROJECT_STATUS, ISSUE_FLAG, ISSUE_NOTE, PIN_FLAG, PIN_NOTE, OWNER_EMAIL, OWNER_NAME, SO_DATE, IV_DATE, INSTALL_STATUS, INSTALL_DATE, NEED_SITE_VISIT, PO_NEEDED, AI_NEEDED, STEP_NEEDED, CM_NEEDED, CAPEX_NEEDED, GR_NEEDED, BILLING_NEEDED, SR_NEEDED, DR_NEEDED, SF_NEEDED, SX_NEEDED, CANCEL_STATUS, DELETED_FLAG, REMARK, CREATED_AT, CREATED_BY, UPDATED_AT, UPDATED_BY" + " FROM HT_PROJECT WHERE NVL(DELETED_FLAG,'N') = 'N' AND CLOSE_STATUS IS NULL AND (ISSUE_FLAG = 'Y' OR NVL(UPDATED_AT, CREATED_AT) < SYSDATE - :warnDays)";
    private static final String RR = "SELECT COUNT(*) TOTAL, SUM(CASE WHEN INSTALL_DATE IS NOT NULL OR STEP_NEEDED = 'Y' THEN 1 ELSE 0 END) INSTALLED, SUM(CASE WHEN QUOTATION_REF_NO IS NOT NULL THEN 1 ELSE 0 END) WITH_QT, SUM(CASE WHEN INVOICE_NO IS NOT NULL THEN 1 ELSE 0 END) WITH_IV FROM HT_PROJECT WHERE NVL(DELETED_FLAG,'N') = 'N'";
    private static final String WORKPATH = "SELECT P.PROJECT_ID, P.EO_NO, P.CURRENT_STAGE, P.CUSTOMER_NAME, P.SO_DATE, TRUNC(SYSDATE - NVL(S.STARTED_AT, NVL(P.UPDATED_AT, P.CREATED_AT))) AGE_DAYS FROM HT_PROJECT P LEFT JOIN HT_PROJECT_STAGE S ON S.PROJECT_ID = P.PROJECT_ID AND S.STAGE_CODE = P.CURRENT_STAGE WHERE NVL(P.DELETED_FLAG,'N') = 'N' AND P.CLOSE_STATUS IS NULL";
    private static final String SYNC_BASE = "UPDATE OM_OE_ORDER SET CLOSE_DATE = :closeDate, CLOSE_BY = :actor, LAST_UPDATE_DATE = SYSDATE, LAST_UPDATE_BY = :actor WHERE ORDER_ID = :orderId";
    private static final String SYNC_EXTRA = "UPDATE OM_OE_ORDER SET CLOSE_STATUS = :closeStatus, CLOSE_DATE = :closeDate, CLOSE_BY = :actor, LAST_UPDATE_DATE = SYSDATE, LAST_UPDATE_BY = :actor WHERE ORDER_ID = :orderId";

    private final NamedParameterJdbcTemplate jdbc;
    private final boolean hongtaOrderColumns;

    public ProjectRepositoryWrapper(NamedParameterJdbcTemplate jdbc) {
        this.jdbc = jdbc;
        Integer count = jdbc.queryForObject("SELECT COUNT(*) FROM USER_TAB_COLUMNS WHERE TABLE_NAME = 'OM_OE_ORDER' AND COLUMN_NAME = 'CLOSE_STATUS'", new MapSqlParameterSource(), Integer.class);
        this.hongtaOrderColumns = count != null && count > 0;
    }

    @Override
    public PageResult<Project> search(String query, String stage, String orderType, Long customerId, Integer yearNo, String status, String issueOnly, int page, int size) {
        int safePage = SqlPage.page(page);
        int safeSize = SqlPage.size(size);
        MapSqlParameterSource params = filters(query, stage, orderType, customerId, yearNo, status, issueOnly);
        Long total = jdbc.queryForObject(SqlPage.count(SEARCH), params, Long.class);
        params.addValue("startRow", SqlPage.start(safePage, safeSize));
        params.addValue("endRow", SqlPage.end(safePage, safeSize));
        List<Project> items = jdbc.query(SqlPage.wrap(SEARCH, "NVL(UPDATED_AT, CREATED_AT) DESC, PROJECT_ID DESC"), params, ProjectRowMapper.INSTANCE);
        return new PageResult<>(items, total == null ? 0 : total, safePage, safeSize);
    }

    @Override
    public Optional<Project> findById(long projectId) {
        String sql = "SELECT PROJECT_ID, ORDER_ID, EO_NO, ORDER_TYPE, CUSTOMER_ID, CUSTOMER_CODE, CUSTOMER_NAME, QUOTATION_REF_NO, INVOICE_NO, BILLING_NO, PAYMENT_CODE, SR_NO, AI_NO, CAPEX_NO, GR_NO, PO_NO, CLOSE_STATUS, CLOSE_DATE, CLOSE_BY, BALANCE_AMOUNT, AMOUNT, VAT_AMOUNT, WHT_AMOUNT, NET_AMOUNT, CURRENT_STAGE, PROJECT_STATUS, ISSUE_FLAG, ISSUE_NOTE, PIN_FLAG, PIN_NOTE, OWNER_EMAIL, OWNER_NAME, SO_DATE, IV_DATE, INSTALL_STATUS, INSTALL_DATE, NEED_SITE_VISIT, PO_NEEDED, AI_NEEDED, STEP_NEEDED, CM_NEEDED, CAPEX_NEEDED, GR_NEEDED, BILLING_NEEDED, SR_NEEDED, DR_NEEDED, SF_NEEDED, SX_NEEDED, CANCEL_STATUS, DELETED_FLAG, REMARK, CREATED_AT, CREATED_BY, UPDATED_AT, UPDATED_BY FROM HT_PROJECT WHERE PROJECT_ID = :projectId AND NVL(DELETED_FLAG,'N') = 'N'";
        return jdbc.query(sql, new MapSqlParameterSource("projectId", projectId), ProjectRowMapper.INSTANCE).stream().findFirst();
    }

    @Override
    public long insert(Project row, String actor) {
        Long id = jdbc.queryForObject(NEXT_ID, new MapSqlParameterSource(), Long.class);
        jdbc.update(INSERT, params(id, row, actor));
        return id;
    }

    @Override
    public void update(Project row, String actor) {
        jdbc.update(UPDATE, params(row.projectId(), row, actor));
    }

    @Override
    public void saveStage(long projectId, String stageCode, String statusCode, String statusNote, String assignee, String actor) {
        jdbc.update(MERGE_STAGE, new MapSqlParameterSource().addValue("projectId", projectId).addValue("stageCode", stageCode).addValue("statusCode", statusCode).addValue("statusNote", statusNote).addValue("assignee", assignee));
        jdbc.update(TOUCH_STAGE, new MapSqlParameterSource().addValue("projectId", projectId).addValue("stageCode", stageCode).addValue("actor", actor));
    }

    @Override
    public List<ProjectStage> stages(long projectId) {
        return jdbc.query(STAGES, new MapSqlParameterSource("projectId", projectId), ProjectStageRowMapper.INSTANCE);
    }

    @Override
    public void close(long projectId, String closeStatus, LocalDate closeDate, String actor) {
        jdbc.update(CLOSE, new MapSqlParameterSource().addValue("projectId", projectId).addValue("closeStatus", closeStatus).addValue("closeDate", Db.date(closeDate)).addValue("actor", actor));
    }

    @Override
    public void cancel(long projectId, String cancelStatus, String actor) {
        jdbc.update(CANCEL, new MapSqlParameterSource().addValue("projectId", projectId).addValue("cancelStatus", cancelStatus).addValue("actor", actor));
    }

    @Override
    public void pin(long projectId, String pinFlag, String pinNote, String actor) {
        jdbc.update(PIN, new MapSqlParameterSource().addValue("projectId", projectId).addValue("pinFlag", pinFlag).addValue("pinNote", pinNote).addValue("actor", actor));
    }

    @Override
    public void softDelete(long projectId, String actor) {
        jdbc.update(DELETE, new MapSqlParameterSource().addValue("projectId", projectId).addValue("actor", actor));
    }

    @Override
    public List<StageCount> pipeline() {
        return jdbc.query(PIPELINE, new MapSqlParameterSource(), (rs, n) -> new StageCount(rs.getString("STAGE_CODE"), rs.getLong("CNT")));
    }

    @Override
    public List<OutstandingRow> outstanding(Integer yearNo, Long customerId) {
        return jdbc.query(OUTSTANDING, new MapSqlParameterSource().addValue("yearNo", yearNo).addValue("customerId", customerId),
                (rs, n) -> new OutstandingRow(rs.getString("BUCKET"), rs.getString("CUSTOMER_NAME"), Db.integer(rs, "YR"), Db.num(rs, "BALANCE"), rs.getLong("JOBS")));
    }

    @Override
    public List<Project> commission(LocalDate start, LocalDate end, String ownerEmail) {
        return jdbc.query(COMMISSION, new MapSqlParameterSource().addValue("startDate", Db.date(start)).addValue("endDate", Db.date(end)).addValue("ownerEmail", ownerEmail), ProjectRowMapper.INSTANCE);
    }

    @Override
    public List<Project> capexGr() {
        return jdbc.query(CAPEX, new MapSqlParameterSource(), ProjectRowMapper.INSTANCE);
    }

    @Override
    public List<Project> urgent(int warnDays) {
        return jdbc.query(URGENT, new MapSqlParameterSource("warnDays", warnDays), ProjectRowMapper.INSTANCE);
    }

    @Override
    public RrCounts rr() {
        return jdbc.queryForObject(RR, new MapSqlParameterSource(), (rs, n) -> new RrCounts(rs.getLong("TOTAL"), rs.getLong("INSTALLED"), rs.getLong("WITH_QT"), rs.getLong("WITH_IV")));
    }

    @Override
    public List<WorkPathRow> workPath() {
        return jdbc.query(WORKPATH, new MapSqlParameterSource(), (rs, n) -> new WorkPathRow(rs.getLong("PROJECT_ID"), rs.getString("EO_NO"), rs.getString("CURRENT_STAGE"), rs.getString("CUSTOMER_NAME"), Db.getDate(rs, "SO_DATE"), Db.lng(rs, "AGE_DAYS")));
    }

    @Override
    public void syncOrderClose(Long orderId, String closeStatus, LocalDate closeDate, String actor) {
        if (orderId == null) {
            return;
        }
        MapSqlParameterSource params = new MapSqlParameterSource().addValue("orderId", orderId).addValue("closeStatus", closeStatus).addValue("closeDate", Db.date(closeDate)).addValue("actor", actor);
        try {
            jdbc.update(hongtaOrderColumns ? SYNC_EXTRA : SYNC_BASE, params);
        } catch (DataAccessException ignored) {
            jdbc.update(SYNC_BASE, params);
        }
    }

    private MapSqlParameterSource filters(String query, String stage, String orderType, Long customerId, Integer yearNo, String status, String issueOnly) {
        return new MapSqlParameterSource().addValue("q", query).addValue("stage", stage).addValue("orderType", orderType).addValue("customerId", customerId).addValue("yearNo", yearNo).addValue("status", status).addValue("issueOnly", issueOnly);
    }

    private MapSqlParameterSource params(Long id, Project row, String actor) {
        return new MapSqlParameterSource()
                .addValue("projectId", id)
                .addValue("actor", actor)
                .addValue("orderId", row.orderId())
                .addValue("eoNo", row.eoNo())
                .addValue("orderType", row.orderType())
                .addValue("customerId", row.customerId())
                .addValue("customerCode", row.customerCode())
                .addValue("customerName", row.customerName())
                .addValue("quotationRefNo", row.quotationRefNo())
                .addValue("invoiceNo", row.invoiceNo())
                .addValue("billingNo", row.billingNo())
                .addValue("paymentCode", row.paymentCode())
                .addValue("srNo", row.srNo())
                .addValue("aiNo", row.aiNo())
                .addValue("capexNo", row.capexNo())
                .addValue("grNo", row.grNo())
                .addValue("poNo", row.poNo())
                .addValue("closeStatus", row.closeStatus())
                .addValue("closeDate", Db.date(row.closeDate()))
                .addValue("closeBy", row.closeBy())
                .addValue("balanceAmount", row.balanceAmount())
                .addValue("amount", row.amount())
                .addValue("vatAmount", row.vatAmount())
                .addValue("whtAmount", row.whtAmount())
                .addValue("netAmount", row.netAmount())
                .addValue("currentStage", row.currentStage())
                .addValue("projectStatus", row.projectStatus())
                .addValue("issueFlag", row.issueFlag())
                .addValue("issueNote", row.issueNote())
                .addValue("pinFlag", row.pinFlag())
                .addValue("pinNote", row.pinNote())
                .addValue("ownerEmail", row.ownerEmail())
                .addValue("ownerName", row.ownerName())
                .addValue("soDate", Db.date(row.soDate()))
                .addValue("ivDate", Db.date(row.ivDate()))
                .addValue("installStatus", row.installStatus())
                .addValue("installDate", Db.date(row.installDate()))
                .addValue("needSiteVisit", row.needSiteVisit())
                .addValue("poNeeded", row.poNeeded())
                .addValue("aiNeeded", row.aiNeeded())
                .addValue("stepNeeded", row.stepNeeded())
                .addValue("cmNeeded", row.cmNeeded())
                .addValue("capexNeeded", row.capexNeeded())
                .addValue("grNeeded", row.grNeeded())
                .addValue("billingNeeded", row.billingNeeded())
                .addValue("srNeeded", row.srNeeded())
                .addValue("drNeeded", row.drNeeded())
                .addValue("sfNeeded", row.sfNeeded())
                .addValue("sxNeeded", row.sxNeeded())
                .addValue("cancelStatus", row.cancelStatus())
                .addValue("remark", row.remark());
    }
}
