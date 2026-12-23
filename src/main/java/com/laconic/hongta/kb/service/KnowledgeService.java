package com.laconic.hongta.kb.service;

import com.laconic.hongta.common.PageResponse;
import com.laconic.hongta.kb.dto.request.KnowledgeRequest;
import com.laconic.hongta.kb.dto.response.KnowledgeResponse;

public interface KnowledgeService {
    PageResponse<KnowledgeResponse> search(String query, int page, int size);
    KnowledgeResponse get(long id);
    KnowledgeResponse create(KnowledgeRequest request);
    KnowledgeResponse update(long id, KnowledgeRequest request);
}
