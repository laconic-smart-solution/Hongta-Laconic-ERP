package com.laconic.hongta.store.repositorywrapper;

import com.laconic.hongta.common.Db;
import com.laconic.hongta.store.model.ProjectScalars;
import com.laconic.hongta.store.model.StoredDoc;
import com.laconic.hongta.store.repository.StoreRepository;
import java.sql.Types;
import java.util.List;
import java.util.Optional;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class StoreRepositoryWrapper implements StoreRepository {

    private static final String LIST = """
            SELECT DOC_KEY, BODY FROM (
              SELECT DOC_KEY, BODY,
                     ROW_NUMBER() OVER (ORDER BY CASE WHEN :collection = 'activityLog' THEN UPDATED_AT END DESC, DOC_KEY) RN
                FROM HT_JSON_DOC WHERE COLLECTION_NAME = :collection
            ) WHERE RN BETWEEN :startRow AND :endRow
            """;

    private static final String SAVE = """
            MERGE INTO HT_JSON_DOC t
            USING (SELECT :collection COLLECTION_NAME, :docKey DOC_KEY FROM DUAL) s
               ON (t.COLLECTION_NAME = s.COLLECTION_NAME AND t.DOC_KEY = s.DOC_KEY)
            WHEN MATCHED THEN UPDATE SET BODY = :body, UPDATED_AT = SYSDATE, UPDATED_BY = :actor
            WHEN NOT MATCHED THEN INSERT (DOC_ID, DOC_KEY, COLLECTION_NAME, BODY, UPDATED_AT, UPDATED_BY)
            VALUES (HT_JSON_DOC_SEQ.NEXTVAL, :docKey, :collection, :body, SYSDATE, :actor)
            """;

    private static final String SYNC_PROJECT = """
            MERGE INTO HT_PROJECT t
            USING (SELECT :docKey DOC_KEY FROM DUAL) s
               ON (t.DOC_KEY = s.DOC_KEY)
            WHEN MATCHED THEN UPDATE SET
              EO_NO = :eoNo, ORDER_TYPE = :orderType, CUSTOMER_ID = :customerId, CUSTOMER_CODE = :customerCode,
              CUSTOMER_NAME = :customerName, QUOTATION_REF_NO = :quotationRefNo, INVOICE_NO = :invoiceNo,
              BILLING_NO = :billingNo, PAYMENT_CODE = :paymentCode, SR_NO = :srNo, AI_NO = :aiNo, CAPEX_NO = :capexNo,
              GR_NO = :grNo, PO_NO = :poNo, CLOSE_STATUS = :closeStatus, CLOSE_DATE = :closeDate, CLOSE_BY = :closeBy,
              BALANCE_AMOUNT = :balanceAmount, AMOUNT = :amount, VAT_AMOUNT = :vatAmount, WHT_AMOUNT = :whtAmount,
              NET_AMOUNT = :netAmount, CURRENT_STAGE = :currentStage, PROJECT_STATUS = :projectStatus,
              ISSUE_FLAG = :issueFlag, ISSUE_NOTE = :issueNote, PIN_FLAG = :pinFlag, PIN_NOTE = :pinNote,
              OWNER_EMAIL = :ownerEmail, OWNER_NAME = :ownerName, SO_DATE = :soDate, IV_DATE = :ivDate,
              INSTALL_STATUS = :installStatus, INSTALL_DATE = :installDate, NEED_SITE_VISIT = :needSiteVisit,
              PO_NEEDED = :poNeeded, AI_NEEDED = :aiNeeded, STEP_NEEDED = :stepNeeded, CM_NEEDED = :cmNeeded,
              CAPEX_NEEDED = :capexNeeded, GR_NEEDED = :grNeeded, BILLING_NEEDED = :billingNeeded, SR_NEEDED = :srNeeded,
              DR_NEEDED = :drNeeded, SF_NEEDED = :sfNeeded, SX_NEEDED = :sxNeeded, CANCEL_STATUS = :cancelStatus,
              REMARK = :remark, UPDATED_AT = SYSDATE, UPDATED_BY = :actor
            WHEN NOT MATCHED THEN INSERT (
              PROJECT_ID, DOC_KEY, EO_NO, ORDER_TYPE, CUSTOMER_ID, CUSTOMER_CODE, CUSTOMER_NAME, QUOTATION_REF_NO, INVOICE_NO,
              BILLING_NO, PAYMENT_CODE, SR_NO, AI_NO, CAPEX_NO, GR_NO, PO_NO, CLOSE_STATUS, CLOSE_DATE, CLOSE_BY,
              BALANCE_AMOUNT, AMOUNT, VAT_AMOUNT, WHT_AMOUNT, NET_AMOUNT, CURRENT_STAGE, PROJECT_STATUS, ISSUE_FLAG,
              ISSUE_NOTE, PIN_FLAG, PIN_NOTE, OWNER_EMAIL, OWNER_NAME, SO_DATE, IV_DATE, INSTALL_STATUS, INSTALL_DATE,
              NEED_SITE_VISIT, PO_NEEDED, AI_NEEDED, STEP_NEEDED, CM_NEEDED, CAPEX_NEEDED, GR_NEEDED, BILLING_NEEDED,
              SR_NEEDED, DR_NEEDED, SF_NEEDED, SX_NEEDED, CANCEL_STATUS, DELETED_FLAG, REMARK, CREATED_AT, CREATED_BY,
              UPDATED_AT, UPDATED_BY)
            VALUES (
              :projectId, :docKey, :eoNo, :orderType, :customerId, :customerCode, :customerName, :quotationRefNo, :invoiceNo,
              :billingNo, :paymentCode, :srNo, :aiNo, :capexNo, :grNo, :poNo, :closeStatus, :closeDate, :closeBy,
              :balanceAmount, :amount, :vatAmount, :whtAmount, :netAmount, :currentStage, :projectStatus, :issueFlag,
              :issueNote, :pinFlag, :pinNote, :ownerEmail, :ownerName, :soDate, :ivDate, :installStatus, :installDate,
              :needSiteVisit, :poNeeded, :aiNeeded, :stepNeeded, :cmNeeded, :capexNeeded, :grNeeded, :billingNeeded,
              :srNeeded, :drNeeded, :sfNeeded, :sxNeeded, :cancelStatus, 'N', :remark, SYSDATE, :actor, SYSDATE, :actor)
            """;

    private final NamedParameterJdbcTemplate jdbc;

    public StoreRepositoryWrapper(NamedParameterJdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    public List<StoredDoc> list(String collection, int page, int size) {
        int start = (page - 1) * size + 1;
        MapSqlParameterSource params = new MapSqlParameterSource()
                .addValue("collection", collection)
                .addValue("startRow", start)
                .addValue("endRow", start + size - 1);
        return jdbc.query(LIST, params, (rs, n) -> new StoredDoc(Db.str(rs, "DOC_KEY"), Db.str(rs, "BODY")));
    }

    @Override
    public List<StoredDoc> listAll(String collection) {
        return jdbc.query(
                "SELECT DOC_KEY, BODY FROM HT_JSON_DOC WHERE COLLECTION_NAME = :collection ORDER BY DOC_KEY",
                new MapSqlParameterSource("collection", collection),
                (rs, n) -> new StoredDoc(Db.str(rs, "DOC_KEY"), Db.str(rs, "BODY")));
    }

    @Override
    public long count(String collection) {
        Long total = jdbc.queryForObject(
                "SELECT COUNT(*) FROM HT_JSON_DOC WHERE COLLECTION_NAME = :collection",
                new MapSqlParameterSource("collection", collection), Long.class);
        return total == null ? 0 : total;
    }

    @Override
    public String version(List<String> collections) {
        String sql = """
                SELECT COLLECTION_NAME, COUNT(*) CNT, MAX(ORA_ROWSCN) SCN
                  FROM HT_JSON_DOC WHERE COLLECTION_NAME IN (:collections)
                 GROUP BY COLLECTION_NAME ORDER BY COLLECTION_NAME
                """;
        return String.join("|", jdbc.query(sql, new MapSqlParameterSource("collections", collections),
                (rs, n) -> rs.getString("COLLECTION_NAME") + ":" + rs.getLong("CNT") + ":" + rs.getString("SCN")));
    }

    @Override
    public Optional<StoredDoc> find(String collection, String docKey) {
        List<StoredDoc> rows = jdbc.query(
                "SELECT DOC_KEY, BODY FROM HT_JSON_DOC WHERE COLLECTION_NAME = :collection AND DOC_KEY = :docKey",
                keys(collection, docKey),
                (rs, n) -> new StoredDoc(Db.str(rs, "DOC_KEY"), Db.str(rs, "BODY")));
        return rows.stream().findFirst();
    }

    @Override
    public void save(String collection, String docKey, String body, String actor) {
        jdbc.update(SAVE, keys(collection, docKey)
                .addValue("body", body == null ? "{}" : body, Types.CLOB)
                .addValue("actor", actor));
    }

    @Override
    public void delete(String collection, String docKey) {
        jdbc.update("DELETE FROM HT_JSON_DOC WHERE COLLECTION_NAME = :collection AND DOC_KEY = :docKey",
                keys(collection, docKey));
    }

    @Override
    public String nextKey(String collection) {
        String sql = "projects".equals(collection)
                ? "SELECT HT_PROJECT_SEQ.NEXTVAL FROM DUAL"
                : "SELECT HT_JSON_DOC_SEQ.NEXTVAL FROM DUAL";
        Long id = jdbc.queryForObject(sql, new MapSqlParameterSource(), Long.class);
        return id == null ? null : id.toString();
    }

    @Override
    public long projectIdFor(String docKey) {
        List<Long> existing = jdbc.query(
                "SELECT PROJECT_ID FROM HT_PROJECT WHERE DOC_KEY = :docKey",
                new MapSqlParameterSource("docKey", docKey),
                (rs, n) -> rs.getLong(1));
        if (!existing.isEmpty()) {
            return existing.get(0);
        }
        if (docKey != null && docKey.matches("\\d+")) {
            Long taken = jdbc.queryForObject(
                    "SELECT COUNT(*) FROM HT_PROJECT WHERE PROJECT_ID = :id",
                    new MapSqlParameterSource("id", Long.parseLong(docKey)), Long.class);
            if (taken == null || taken == 0) {
                return Long.parseLong(docKey);
            }
        }
        Long next = jdbc.queryForObject("SELECT HT_PROJECT_SEQ.NEXTVAL FROM DUAL", new MapSqlParameterSource(), Long.class);
        return next == null ? 0 : next;
    }

    @Override
    public void syncProject(ProjectScalars row) {
        jdbc.update(SYNC_PROJECT, projectParams(row));
    }

    @Override
    public void markProjectDeleted(String docKey, String actor) {
        jdbc.update("""
                UPDATE HT_PROJECT SET DELETED_FLAG = 'Y', UPDATED_AT = SYSDATE, UPDATED_BY = :actor
                 WHERE DOC_KEY = :docKey
                """, new MapSqlParameterSource().addValue("docKey", docKey).addValue("actor", actor));
    }

    private MapSqlParameterSource keys(String collection, String docKey) {
        return new MapSqlParameterSource().addValue("collection", collection).addValue("docKey", docKey);
    }

    private MapSqlParameterSource projectParams(ProjectScalars row) {
        return new MapSqlParameterSource()
                .addValue("projectId", row.projectId())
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
                .addValue("remark", row.remark())
                .addValue("actor", row.actor())
                .addValue("docKey", row.docKey());
    }
}
