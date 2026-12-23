package com.laconic.hongta.pricelist.repositorywrapper;

        import com.laconic.hongta.common.PageResult;
        import com.laconic.hongta.common.SqlPage;
        import com.laconic.hongta.pricelist.model.PriceItem;
        import com.laconic.hongta.pricelist.repository.PriceItemRepository;
        import com.laconic.hongta.pricelist.rowmapper.PriceItemRowMapper;
        import java.util.List;
        import java.util.Optional;
        import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
        import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
        import org.springframework.stereotype.Repository;

        @Repository
        public class PriceItemRepositoryWrapper implements PriceItemRepository {

            private static final String SEARCH = """
                    SELECT PRICE_ID, BRAND_NAME, ITEM_NAME, SIZE_TEXT, SIGN_PRICE, INSTALL_PRICE, UNIT_NAME, NOTE, CREATED_AT FROM HT_PRICE_ITEM WHERE (:q IS NULL OR LOWER(NVL(BRAND_NAME,' ')) LIKE '%' || LOWER(:q) || '%' OR LOWER(NVL(ITEM_NAME,' ')) LIKE '%' || LOWER(:q) || '%')
                    """;

            private static final String INSERT = """
                    INSERT INTO HT_PRICE_ITEM (PRICE_ID, BRAND_NAME, ITEM_NAME, SIZE_TEXT, SIGN_PRICE, INSTALL_PRICE, UNIT_NAME, NOTE, CREATED_AT)
                    VALUES (:id, :brandName, :itemName, :sizeText, :signPrice, :installPrice, :unitName, :note, SYSDATE)
                    """;

            private static final String UPDATE = """
                    UPDATE HT_PRICE_ITEM SET BRAND_NAME = :brandName, ITEM_NAME = :itemName, SIZE_TEXT = :sizeText, SIGN_PRICE = :signPrice, INSTALL_PRICE = :installPrice, UNIT_NAME = :unitName, NOTE = :note WHERE PRICE_ID = :id
                    """;

            private static final String NEXT_ID = "SELECT HT_PRICE_ITEM_SEQ.NEXTVAL FROM DUAL";

            private final NamedParameterJdbcTemplate jdbc;

            public PriceItemRepositoryWrapper(NamedParameterJdbcTemplate jdbc) {
                this.jdbc = jdbc;
            }

            @Override
            public PageResult<PriceItem> search(String query, int page, int size) {
                int safePage = SqlPage.page(page);
                int safeSize = SqlPage.size(size);
                MapSqlParameterSource params = new MapSqlParameterSource("q", query);
                Long total = jdbc.queryForObject(SqlPage.count(SEARCH), params, Long.class);
                params.addValue("startRow", SqlPage.start(safePage, safeSize));
                params.addValue("endRow", SqlPage.end(safePage, safeSize));
                List<PriceItem> items = jdbc.query(SqlPage.wrap(SEARCH, "BRAND_NAME"), params, PriceItemRowMapper.INSTANCE);
                return new PageResult<>(items, total == null ? 0 : total, safePage, safeSize);
            }

            @Override
            public Optional<PriceItem> findById(long id) {
                String sql = SEARCH + " AND PRICE_ID = :id";
                return jdbc.query(sql, new MapSqlParameterSource().addValue("q", null).addValue("id", id), PriceItemRowMapper.INSTANCE)
                        .stream().findFirst();
            }

            @Override
            public long insert(PriceItem row, String actor) {
                Long id = jdbc.queryForObject(NEXT_ID, new MapSqlParameterSource(), Long.class);
                jdbc.update(INSERT, params(id, row, actor));
                return id;
            }

            @Override
            public void update(long id, PriceItem row) {
                jdbc.update(UPDATE, params(id, row, null));
            }

            private MapSqlParameterSource params(Long id, PriceItem row, String actor) {
                return new MapSqlParameterSource()
                        .addValue("id", id)
                        .addValue("actor", actor)
                        .addValue("brandName", row.brandName())
.addValue("itemName", row.itemName())
.addValue("sizeText", row.sizeText())
.addValue("signPrice", row.signPrice())
.addValue("installPrice", row.installPrice())
.addValue("unitName", row.unitName())
.addValue("note", row.note());
            }
        }
