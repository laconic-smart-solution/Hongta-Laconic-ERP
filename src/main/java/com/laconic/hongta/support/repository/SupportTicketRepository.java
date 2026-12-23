package com.laconic.hongta.support.repository;

import com.laconic.hongta.common.PageResult;
import com.laconic.hongta.support.model.SupportTicket;
import java.util.Optional;

public interface SupportTicketRepository {
    PageResult<SupportTicket> search(String query, int page, int size);
    Optional<SupportTicket> findById(long id);
    long insert(SupportTicket row, String actor);
    void update(long id, SupportTicket row);
}
