package com.laconic.hongta.store.dto.request;

import java.util.List;
import java.util.Map;

public record StoreBatchRequest(List<Item> items) {

    public record Item(String id, Map<String, Object> data, boolean delete) {
    }
}
