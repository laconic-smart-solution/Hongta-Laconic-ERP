package com.laconic.hongta.customer.repositorywrapper;

import com.laconic.hongta.common.BusinessException;
import com.laconic.hongta.common.PageResult;
import com.laconic.hongta.common.SqlPage;
import com.laconic.hongta.customer.model.Customer;
import com.laconic.hongta.customer.repository.CustomerRepository;
import com.laconic.hongta.customer.rowmapper.CustomerRowMapper;
import java.util.List;
import java.util.Optional;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class CustomerRepositoryWrapper implements CustomerRepository {

    private static final String SELECT_LIST = """
            SELECT MC.CUSTOMER_ID, MC.CUSTOMER_CODE, MC.CUSTOMER_NAME, MC.TAX_NO, MC.TEL_1, MC.ADDRESS, MC.STATUS,
                   MC.CUSTOMER_GROUP_ID,
                   NVL((SELECT G.CUSTOMER_GROUP_NAME FROM MOD_CUSTOMER_GROUP G WHERE G.CUSTOMER_GROUP_ID = MC.CUSTOMER_GROUP_ID), MC.CUSTOMER_GROUP) GROUP_NAME,
                   (SELECT MIN(S.SITE_NAME) FROM MOD_CUST_SITE S WHERE S.CUSTOMER_ID = MC.CUSTOMER_ID) SITE_NAME,
                   (SELECT MIN(S.PHONE) FROM MOD_CUST_SITE S WHERE S.CUSTOMER_ID = MC.CUSTOMER_ID) SITE_PHONE,
                   (SELECT MIN(C.CONTACT_PERSON) FROM MOD_CUST_CONTACT C WHERE C.CUSTOMER_ID = MC.CUSTOMER_ID) CONTACT_PERSON,
                   (SELECT MIN(R.EMPLOYEE_ID) FROM MOD_CUST_SALES_REP R WHERE R.CUSTOMER_ID = MC.CUSTOMER_ID) SALES_REP_ID,
                   (SELECT MIN(P.PAYMENT_TERM_ID) FROM MOD_CUSTOMER_PAYMENT P WHERE P.CUSTOMER_ID = MC.CUSTOMER_ID) PAYMENT_TERM_ID,
                   (SELECT MIN(T.PAYMENT_TERM_CODE) FROM MOD_CUSTOMER_PAYMENT P, MOD_PAYMENT_TERM T
                     WHERE P.CUSTOMER_ID = MC.CUSTOMER_ID AND T.PAYMENT_TERM_ID = P.PAYMENT_TERM_ID) PAYMENT_TERM_CODE,
                   (SELECT MIN(T.PAYMENT_TERM_NAME) FROM MOD_CUSTOMER_PAYMENT P, MOD_PAYMENT_TERM T
                     WHERE P.CUSTOMER_ID = MC.CUSTOMER_ID AND T.PAYMENT_TERM_ID = P.PAYMENT_TERM_ID) PAYMENT_TERM_NAME,
                   (SELECT MIN(T.DAYS) FROM MOD_CUSTOMER_PAYMENT P, MOD_PAYMENT_TERM T
                     WHERE P.CUSTOMER_ID = MC.CUSTOMER_ID AND T.PAYMENT_TERM_ID = P.PAYMENT_TERM_ID) PAYMENT_DAYS
            """;

    private static final String FLAGS_PLAIN = ", 'N' CAPEX_NEEDED_FLAG, 'N' GR_NEEDED_FLAG";
    private static final String FLAGS_ERP = ", NVL(MC.CAPEX_NEEDED_FLAG,'N') CAPEX_NEEDED_FLAG, NVL(MC.GR_NEEDED_FLAG,'N') GR_NEEDED_FLAG";
    private static final String FLAGS_EXT = """
            , (SELECT E.CAPEX_NEEDED_FLAG FROM HT_CUSTOMER_EXT E WHERE E.CUSTOMER_ID = MC.CUSTOMER_ID) CAPEX_NEEDED_FLAG,
              (SELECT E.GR_NEEDED_FLAG FROM HT_CUSTOMER_EXT E WHERE E.CUSTOMER_ID = MC.CUSTOMER_ID) GR_NEEDED_FLAG
            """;

    private static final String FROM_WHERE = """
              FROM MOD_CUSTOMER MC
             WHERE (:q IS NULL OR UPPER(MC.CUSTOMER_CODE) LIKE '%' || UPPER(:q) || '%'
                    OR UPPER(NVL(MC.CUSTOMER_NAME, ' ')) LIKE '%' || UPPER(:q) || '%'
                    OR UPPER(NVL(MC.TAX_NO, ' ')) LIKE '%' || UPPER(:q) || '%')
               AND (:customerId IS NULL OR MC.CUSTOMER_ID = :customerId)
            """;

    private static final String INSERT = """
            INSERT INTO MOD_CUSTOMER (CUSTOMER_ID, CUSTOMER_CODE, CUSTOMER_NAME, TAX_NO, TEL_1, ADDRESS,
                CUSTOMER_GROUP_ID, CUSTOMER_GROUP, CREATION_DATE, CREATED_DATE, LAST_UPDATED_DATE, LAST_UPDATED_BY)
            VALUES (:customerId, :customerCode, :customerName, :taxNo, :tel, :address,
                :groupId, :groupName, SYSDATE, SYSDATE, SYSDATE, :actor)
            """;

    private static final String UPDATE = """
            UPDATE MOD_CUSTOMER
               SET CUSTOMER_NAME = :customerName, TAX_NO = :taxNo, TEL_1 = :tel, ADDRESS = :address,
                   CUSTOMER_GROUP_ID = :groupId, CUSTOMER_GROUP = :groupName,
                   LAST_UPDATED_DATE = SYSDATE, LAST_UPDATED_BY = :actor
             WHERE CUSTOMER_ID = :customerId
            """;

    private static final String UPDATE_SITE = """
            UPDATE MOD_CUST_SITE
               SET SITE_NAME = NVL(:siteName, SITE_NAME), ADDRESS = NVL(:address, ADDRESS),
                   PHONE = NVL(:sitePhone, PHONE), LAST_UPDATE_DATE = SYSDATE, LAST_UPDATED_BY = :actor
             WHERE SITE_ID = (SELECT MIN(SITE_ID) FROM MOD_CUST_SITE WHERE CUSTOMER_ID = :customerId)
            """;

    private static final String UPDATE_CONTACT = """
            UPDATE MOD_CUST_CONTACT
               SET CONTACT_PERSON = NVL(:contactPerson, CONTACT_PERSON), PHONE = NVL(:sitePhone, PHONE),
                   LAST_UPDATE_DATE = SYSDATE, LAST_UPDATED_BY = :actor
             WHERE CONTACT_ID = (SELECT MIN(CONTACT_ID) FROM MOD_CUST_CONTACT WHERE CUSTOMER_ID = :customerId)
            """;

    private static final String UPDATE_ERP_FLAGS = """
            UPDATE MOD_CUSTOMER SET CAPEX_NEEDED_FLAG = :capex, GR_NEEDED_FLAG = :gr WHERE CUSTOMER_ID = :customerId
            """;

    private static final String MERGE_EXT_FLAGS = """
            MERGE INTO HT_CUSTOMER_EXT e
            USING (SELECT :customerId CUSTOMER_ID FROM DUAL) s
               ON (e.CUSTOMER_ID = s.CUSTOMER_ID)
             WHEN MATCHED THEN UPDATE SET CAPEX_NEEDED_FLAG = :capex, GR_NEEDED_FLAG = :gr
             WHEN NOT MATCHED THEN INSERT (CUSTOMER_ID, CAPEX_NEEDED_FLAG, GR_NEEDED_FLAG)
                  VALUES (:customerId, :capex, :gr)
            """;

    private static final String CODE_TAKEN = "SELECT COUNT(*) FROM MOD_CUSTOMER WHERE CUSTOMER_CODE = :customerCode";
    private static final String GROUP_NAME = "SELECT CUSTOMER_GROUP_NAME FROM MOD_CUSTOMER_GROUP WHERE CUSTOMER_GROUP_ID = :groupId";
    private static final String NEXT_ID = "SELECT MOD_CUSTOMER_SEQ.NEXTVAL FROM DUAL";

    private final NamedParameterJdbcTemplate jdbc;
    private final String searchSql;
    private final boolean erpFlags;
    private final boolean extFlags;

    public CustomerRepositoryWrapper(NamedParameterJdbcTemplate jdbc) {
        this.jdbc = jdbc;
        this.erpFlags = count("SELECT COUNT(*) FROM USER_TAB_COLUMNS WHERE TABLE_NAME = 'MOD_CUSTOMER' AND COLUMN_NAME = 'CAPEX_NEEDED_FLAG'") > 0;
        this.extFlags = count("SELECT COUNT(*) FROM USER_TABLES WHERE TABLE_NAME = 'HT_CUSTOMER_EXT'") > 0;
        String flags = erpFlags ? FLAGS_ERP : (extFlags ? FLAGS_EXT : FLAGS_PLAIN);
        this.searchSql = SELECT_LIST + flags + FROM_WHERE;
    }

    @Override
    public PageResult<Customer> search(String query, int page, int size) {
        int safePage = SqlPage.page(page);
        int safeSize = SqlPage.size(size);
        MapSqlParameterSource params = baseParams(query, null);
        Long total = jdbc.queryForObject(SqlPage.count(searchSql), params, Long.class);
        params.addValue("startRow", SqlPage.start(safePage, safeSize));
        params.addValue("endRow", SqlPage.end(safePage, safeSize));
        List<Customer> items = jdbc.query(SqlPage.wrap(searchSql, "CUSTOMER_CODE, CUSTOMER_ID"), params, CustomerRowMapper.INSTANCE);
        return new PageResult<>(items, total == null ? 0 : total, safePage, safeSize);
    }

    @Override
    public Optional<Customer> findById(long customerId) {
        List<Customer> rows = jdbc.query(searchSql, baseParams(null, customerId), CustomerRowMapper.INSTANCE);
        return rows.stream().findFirst();
    }

    @Override
    public long insert(Customer customer, String actor) {
        Long id = jdbc.queryForObject(NEXT_ID, new MapSqlParameterSource(), Long.class);
        jdbc.update(INSERT, writeParams(id, customer, actor));
        return id;
    }

    @Override
    public void update(Customer customer, String actor) {
        int rows = jdbc.update(UPDATE, writeParams(customer.customerId(), customer, actor));
        if (rows == 0) {
            throw new BusinessException("Customer not found");
        }
    }

    @Override
    public void updateSiteAndContact(long customerId, String siteName, String address, String sitePhone, String contactPerson, String actor) {
        MapSqlParameterSource params = new MapSqlParameterSource()
                .addValue("customerId", customerId)
                .addValue("siteName", siteName)
                .addValue("address", address)
                .addValue("sitePhone", sitePhone)
                .addValue("contactPerson", contactPerson)
                .addValue("actor", actor);
        jdbc.update(UPDATE_SITE, params);
        jdbc.update(UPDATE_CONTACT, params);
    }

    @Override
    public void updateFlags(long customerId, String capexNeeded, String grNeeded) {
        if (!erpFlags && !extFlags) {
            throw new BusinessException("Capex/GR flags are not installed. Run sql/HT_APP_TABLES.sql");
        }
        MapSqlParameterSource params = new MapSqlParameterSource()
                .addValue("customerId", customerId)
                .addValue("capex", capexNeeded)
                .addValue("gr", grNeeded);
        if (erpFlags) {
            jdbc.update(UPDATE_ERP_FLAGS, params);
        }
        if (extFlags) {
            jdbc.update(MERGE_EXT_FLAGS, params);
        }
    }

    @Override
    public boolean codeTaken(String customerCode) {
        Integer count = jdbc.queryForObject(CODE_TAKEN, new MapSqlParameterSource("customerCode", customerCode), Integer.class);
        return count != null && count > 0;
    }

    @Override
    public String groupName(Long groupId) {
        if (groupId == null) {
            return null;
        }
        List<String> names = jdbc.query(GROUP_NAME, new MapSqlParameterSource("groupId", groupId), (rs, n) -> rs.getString(1));
        return names.isEmpty() ? null : names.get(0);
    }

    private int count(String sql) {
        Integer value = jdbc.queryForObject(sql, new MapSqlParameterSource(), Integer.class);
        return value == null ? 0 : value;
    }

    private MapSqlParameterSource baseParams(String query, Long customerId) {
        return new MapSqlParameterSource().addValue("q", query).addValue("customerId", customerId);
    }

    private MapSqlParameterSource writeParams(Long customerId, Customer customer, String actor) {
        return new MapSqlParameterSource()
                .addValue("customerId", customerId)
                .addValue("customerCode", customer.customerCode())
                .addValue("customerName", customer.customerName())
                .addValue("taxNo", customer.taxNo())
                .addValue("tel", customer.tel())
                .addValue("address", customer.address())
                .addValue("groupId", customer.customerGroupId())
                .addValue("groupName", customer.groupName())
                .addValue("actor", actor);
    }
}
