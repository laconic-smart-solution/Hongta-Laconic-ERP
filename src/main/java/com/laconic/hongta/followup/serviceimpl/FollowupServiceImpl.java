package com.laconic.hongta.followup.serviceimpl;

import com.laconic.hongta.activity.service.ActivityService;
import com.laconic.hongta.common.AccessGuard;
import com.laconic.hongta.common.Db;
import com.laconic.hongta.common.NotFoundException;
import com.laconic.hongta.common.PageResponse;
import com.laconic.hongta.followup.dto.request.FollowupRequest;
import com.laconic.hongta.followup.dto.response.FollowupResponse;
import com.laconic.hongta.followup.model.Followup;
import com.laconic.hongta.followup.repository.FollowupRepository;
import com.laconic.hongta.followup.service.FollowupService;
import com.laconic.hongta.followup.validation.FollowupValidator;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class FollowupServiceImpl implements FollowupService {

    private final FollowupRepository repository;
    private final FollowupValidator validator;
    private final AccessGuard access;
    private final ActivityService activity;

    public FollowupServiceImpl(FollowupRepository repository, FollowupValidator validator, AccessGuard access, ActivityService activity) {
        this.repository = repository;
        this.validator = validator;
        this.access = access;
        this.activity = activity;
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<FollowupResponse> search(String query, int page, int size) {
        access.requirePage("followups");
        boolean money = access.canSeeAmount();
        var result = repository.search(Db.blankToNull(query), page, size);
        return new PageResponse<>(result.items().stream().map(row -> FollowupResponse.from(row, money)).toList(),
                result.total(), result.page(), result.size());
    }

    @Override
    @Transactional(readOnly = true)
    public FollowupResponse get(long id) {
        access.requirePage("followups");
        return FollowupResponse.from(require(id), access.canSeeAmount());
    }

    @Override
    @Transactional
    public FollowupResponse create(FollowupRequest request) {
        access.requireCap("edit");
        validator.validate(request);
        String actor = access.current().email();
        long id = repository.insert(model(0, request, actor), actor);
        activity.record("create", "followup", Long.toString(id), "Create Followup");
        return FollowupResponse.from(require(id), access.canSeeAmount());
    }

    @Override
    @Transactional
    public FollowupResponse update(long id, FollowupRequest request) {
        access.requireCap("edit");
        validator.validate(request);
        require(id);
        repository.update(id, model(id, request, access.current().email()));
        activity.record("update", "followup", Long.toString(id), "Update Followup");
        return FollowupResponse.from(require(id), access.canSeeAmount());
    }

    private Followup require(long id) {
        return repository.findById(id).orElseThrow(() -> new NotFoundException("Followup not found"));
    }

    private Followup model(long id, FollowupRequest request, String actor) {
        return new Followup(id, request.projectId(), com.laconic.hongta.common.Db.blankToNull(request.docNo()), request.title().trim(), com.laconic.hongta.common.Db.blankToNull(request.statusCode()), com.laconic.hongta.common.Db.blankToNull(request.assigneeName()), request.dueDate(), com.laconic.hongta.common.Db.blankToNull(request.note()), null, actor);
    }
}
