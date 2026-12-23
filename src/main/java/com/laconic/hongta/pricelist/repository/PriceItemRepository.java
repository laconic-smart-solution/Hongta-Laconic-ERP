package com.laconic.hongta.pricelist.repository;

import com.laconic.hongta.common.PageResult;
import com.laconic.hongta.pricelist.model.PriceItem;
import java.util.Optional;

public interface PriceItemRepository {
    PageResult<PriceItem> search(String query, int page, int size);
    Optional<PriceItem> findById(long id);
    long insert(PriceItem row, String actor);
    void update(long id, PriceItem row);
}
