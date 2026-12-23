package com.laconic.hongta.support.serviceimpl;

import com.laconic.hongta.activity.service.ActivityService;
import com.laconic.hongta.common.AccessGuard;
import com.laconic.hongta.common.Db;
import com.laconic.hongta.common.ForbiddenException;
import com.laconic.hongta.common.NotFoundException;
import com.laconic.hongta.common.PageResponse;
import com.laconic.hongta.support.dto.request.SupportTicketRequest;
import com.laconic.hongta.support.dto.response.SupportTicketResponse;
import com.laconic.hongta.support.model.SupportTicket;
import com.laconic.hongta.support.repository.SupportTicketRepository;
import com.laconic.hongta.support.service.SupportTicketService;
import com.laconic.hongta.support.validation.SupportTicketValidator;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class SupportTicketServiceImpl implements SupportTicketService {

    private final SupportTicketRepository repository;
    private final SupportTicketValidator validator;
    private final AccessGuard access;
    private final ActivityService activity;

    public SupportTicketServiceImpl(SupportTicketRepository repository, SupportTicketValidator validator, AccessGuard access, ActivityService activity) {
        this.repository = repository;
        this.validator = validator;
        this.access = access;
        this.activity = activity;
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<SupportTicketResponse> search(String query, int page, int size) {
        requireSupportReader();
        boolean money = access.canSeeAmount();
        var result = repository.search(Db.blankToNull(query), page, size);
        return new PageResponse<>(result.items().stream().map(row -> SupportTicketResponse.from(row, money)).toList(),
                result.total(), result.page(), result.size());
    }

    @Override
    @Transactional(readOnly = true)
    public SupportTicketResponse get(long id) {
        requireSupportReader();
        return SupportTicketResponse.from(require(id), access.canSeeAmount());
    }

    @Override
    @Transactional
    public SupportTicketResponse create(SupportTicketRequest request) {
        access.current();
        validator.validate(request);
        String actor = access.current().email();
        long id = repository.insert(model(0, request, actor), actor);
        activity.record("create", "support", Long.toString(id), "Create SupportTicket");
        return SupportTicketResponse.from(require(id), access.canSeeAmount());
    }

    @Override
    @Transactional
    public SupportTicketResponse update(long id, SupportTicketRequest request) {
        access.requireCap("techSupport");
        validator.validate(request);
        require(id);
        repository.update(id, model(id, request, access.current().email()));
        activity.record("update", "support", Long.toString(id), "Update SupportTicket");
        return SupportTicketResponse.from(require(id), access.canSeeAmount());
    }

    private void requireSupportReader() {
        var user = access.current();
        if (!user.hasPage("support") && !user.hasCap("techSupport")) {
            throw new ForbiddenException("Missing page support");
        }
    }

    private SupportTicket require(long id) {
        return repository.findById(id).orElseThrow(() -> new NotFoundException("SupportTicket not found"));
    }

    private SupportTicket model(long id, SupportTicketRequest request, String actor) {
        return new SupportTicket(id, request.title().trim(), com.laconic.hongta.common.Db.blankToNull(request.body()), com.laconic.hongta.common.Db.blankToNull(request.statusCode()), com.laconic.hongta.common.Db.blankToNull(request.reporterEmail()), com.laconic.hongta.common.Db.blankToNull(request.assigneeEmail()), com.laconic.hongta.common.Db.blankToNull(request.replyText()));
    }
}
