package com.laconic.hongta.document.repositorywrapper;
import com.laconic.hongta.common.Db;
import com.laconic.hongta.document.model.ErpDoc;
import com.laconic.hongta.document.repository.DocumentRepository;
import com.laconic.hongta.document.rowmapper.ErpDocRowMapper;
import java.util.Map;
import java.util.Optional;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;
@Repository
public class DocumentRepositoryWrapper implements DocumentRepository {
    private static final Map<String, String> FIND = Map.of(
        "QT", "SELECT QUOTATION_ID ERP_ID, QUOTATION_REF_NO DOC_NO, TOTAL_AMOUNT AMOUNT, QUOTATION_DATE DOC_DATE, CUSTOMER_ID, (SELECT CUSTOMER_NAME FROM MOD_CUSTOMER C WHERE C.CUSTOMER_ID = Q.CUSTOMER_ID) CUSTOMER_NAME, NULL ORDER_TYPE FROM OM_QUOTATION_QUOTATION Q WHERE QUOTATION_REF_NO = :docNo AND ROWNUM = 1",
        "SO", "SELECT ORDER_ID ERP_ID, EO_NO DOC_NO, TOTAL_AMOUNT AMOUNT, EO_CREATION_DATE DOC_DATE, CUSTOMER_ID, (SELECT CUSTOMER_NAME FROM MOD_CUSTOMER C WHERE C.CUSTOMER_ID = O.CUSTOMER_ID) CUSTOMER_NAME, ORDER_TYPE FROM OM_OE_ORDER O WHERE EO_NO = :docNo AND ROWNUM = 1",
        "IV", "SELECT INVOICE_ID ERP_ID, INVOICE_NO DOC_NO, TRADING_AMOUNT AMOUNT, INVOICE_DATE DOC_DATE, CUSTOMER_ID, CUSTOMER_NAME, INVOICE_TYPE ORDER_TYPE FROM FM_AR_INVOICE WHERE INVOICE_NO = :docNo AND ROWNUM = 1",
        "BI", "SELECT BILLING_ACCEPTANCE_ID ERP_ID, BILLING_ACCEPTANCE_CODE DOC_NO, AMOUNT, BILLING_DATE DOC_DATE, CUSTOMER_ID, CUSTOMER_NAME, NULL ORDER_TYPE FROM FM_AR_BILLING_ACCEPT WHERE BILLING_ACCEPTANCE_CODE = :docNo AND ROWNUM = 1",
        "RE", "SELECT PAYMENT_ID ERP_ID, PAYMENT_CODE DOC_NO, AMOUNT, PAYMENT_DATE DOC_DATE, CUSTOMER_ID, CUSTOMER_NAME, NULL ORDER_TYPE FROM FM_AR_PAYMENT WHERE PAYMENT_CODE = :docNo AND ROWNUM = 1",
        "SR", "SELECT D.PAYMENT_DETAIL_ID ERP_ID, P.PAYMENT_CODE DOC_NO, D.PAYMENT_AMOUNT AMOUNT, P.PAYMENT_DATE DOC_DATE, P.CUSTOMER_ID, P.CUSTOMER_NAME, D.PAYMENT_TYPE ORDER_TYPE FROM FM_AR_PAYMENT_DETAIL D, FM_AR_PAYMENT P WHERE D.PAYMENT_ID = P.PAYMENT_ID AND P.PAYMENT_CODE = :docNo AND ROWNUM = 1"
    );
    private static final String LINK_QT = "UPDATE HT_PROJECT SET QUOTATION_REF_NO = :docNo, UPDATED_AT = SYSDATE, UPDATED_BY = :actor WHERE PROJECT_ID = :projectId";
    private static final String LINK_SO = "UPDATE HT_PROJECT SET EO_NO = :docNo, ORDER_ID = :erpId, ORDER_TYPE = NVL(:orderType, ORDER_TYPE), SO_DATE = NVL(:docDate, SO_DATE), CUSTOMER_ID = NVL(CUSTOMER_ID, :customerId), UPDATED_AT = SYSDATE, UPDATED_BY = :actor WHERE PROJECT_ID = :projectId";
    private static final String LINK_IV = "UPDATE HT_PROJECT SET INVOICE_NO = :docNo, IV_DATE = NVL(:docDate, IV_DATE), UPDATED_AT = SYSDATE, UPDATED_BY = :actor WHERE PROJECT_ID = :projectId";
    private static final String LINK_BI = "UPDATE HT_PROJECT SET BILLING_NO = :docNo, UPDATED_AT = SYSDATE, UPDATED_BY = :actor WHERE PROJECT_ID = :projectId";
    private static final String LINK_RE = "UPDATE HT_PROJECT SET PAYMENT_CODE = :docNo, UPDATED_AT = SYSDATE, UPDATED_BY = :actor WHERE PROJECT_ID = :projectId";
    private static final String LINK_SR = "UPDATE HT_PROJECT SET SR_NO = :docNo, UPDATED_AT = SYSDATE, UPDATED_BY = :actor WHERE PROJECT_ID = :projectId";
    private final NamedParameterJdbcTemplate jdbc;
    public DocumentRepositoryWrapper(NamedParameterJdbcTemplate jdbc) { this.jdbc = jdbc; }
    @Override public Optional<ErpDoc> find(String docType, String docNo) {
        String sql = FIND.get(docType);
        if (sql == null) return Optional.empty();
        return jdbc.query(sql, new MapSqlParameterSource("docNo", docNo), ErpDocRowMapper.INSTANCE).stream().findFirst();
    }
    @Override public void link(long projectId, String docType, ErpDoc doc, String typedNo, String actor) {
        String sql = switch (docType) {
            case "QT" -> LINK_QT; case "SO" -> LINK_SO; case "IV" -> LINK_IV; case "BI" -> LINK_BI; case "RE" -> LINK_RE; default -> LINK_SR;
        };
        jdbc.update(sql, new MapSqlParameterSource()
            .addValue("projectId", projectId).addValue("docNo", typedNo).addValue("actor", actor)
            .addValue("erpId", doc == null ? null : doc.id()).addValue("orderType", doc == null ? null : doc.orderType())
            .addValue("docDate", doc == null ? null : Db.date(doc.docDate())).addValue("customerId", doc == null ? null : doc.customerId()));
    }
}
