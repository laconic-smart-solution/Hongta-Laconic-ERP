package com.laconic.hongta.subcontractor.service;

import com.laconic.hongta.common.PageResponse;
import com.laconic.hongta.subcontractor.dto.request.SubcontractorRequest;
import com.laconic.hongta.subcontractor.dto.response.SubcontractorResponse;

public interface SubcontractorService {
    PageResponse<SubcontractorResponse> search(String query, int page, int size);
    SubcontractorResponse get(long id);
    SubcontractorResponse create(SubcontractorRequest request);
    SubcontractorResponse update(long id, SubcontractorRequest request);
}
