package com.laconic.hongta.store.service;

import com.laconic.hongta.common.PageResponse;
import com.laconic.hongta.store.dto.request.StoreBatchRequest;
import java.util.List;
import java.util.Map;

public interface StoreService {

    PageResponse<Map<String, Object>> list(String collection, int page, int size);

    Map<String, Object> get(String collection, String id);

    Map<String, Object> create(String collection, Map<String, Object> body);

    Map<String, Object> save(String collection, String id, Map<String, Object> body);

    Map<String, Object> importDocument(String collection, String id, Map<String, Object> body);

    void delete(String collection, String id);

    List<String> batch(String collection, StoreBatchRequest request);
}
