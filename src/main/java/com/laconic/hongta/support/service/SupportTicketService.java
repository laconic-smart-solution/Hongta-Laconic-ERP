package com.laconic.hongta.support.service;

import com.laconic.hongta.common.PageResponse;
import com.laconic.hongta.support.dto.request.SupportTicketRequest;
import com.laconic.hongta.support.dto.response.SupportTicketResponse;

public interface SupportTicketService {
    PageResponse<SupportTicketResponse> search(String query, int page, int size);
    SupportTicketResponse get(long id);
    SupportTicketResponse create(SupportTicketRequest request);
    SupportTicketResponse update(long id, SupportTicketRequest request);
}
