package com.laconic.hongta.pricelist.service;

import com.laconic.hongta.common.PageResponse;
import com.laconic.hongta.pricelist.dto.request.PriceItemRequest;
import com.laconic.hongta.pricelist.dto.response.PriceItemResponse;

public interface PriceItemService {
    PageResponse<PriceItemResponse> search(String query, int page, int size);
    PriceItemResponse get(long id);
    PriceItemResponse create(PriceItemRequest request);
    PriceItemResponse update(long id, PriceItemRequest request);
}
