package com.laconic.hongta.kb.serviceimpl;

import com.laconic.hongta.activity.service.ActivityService;
import com.laconic.hongta.common.AccessGuard;
import com.laconic.hongta.common.Db;
import com.laconic.hongta.common.NotFoundException;
import com.laconic.hongta.common.PageResponse;
import com.laconic.hongta.kb.dto.request.KnowledgeRequest;
import com.laconic.hongta.kb.dto.response.KnowledgeResponse;
import com.laconic.hongta.kb.model.Knowledge;
import com.laconic.hongta.kb.repository.KnowledgeRepository;
import com.laconic.hongta.kb.service.KnowledgeService;
import com.laconic.hongta.kb.validation.KnowledgeValidator;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class KnowledgeServiceImpl implements KnowledgeService {

    private final KnowledgeRepository repository;
    private final KnowledgeValidator validator;
    private final AccessGuard access;
    private final ActivityService activity;

    public KnowledgeServiceImpl(KnowledgeRepository repository, KnowledgeValidator validator, AccessGuard access, ActivityService activity) {
        this.repository = repository;
        this.validator = validator;
        this.access = access;
        this.activity = activity;
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<KnowledgeResponse> search(String query, int page, int size) {
        access.requirePage("productkb");
        boolean money = access.canSeeAmount();
        var result = repository.search(Db.blankToNull(query), page, size);
        return new PageResponse<>(result.items().stream().map(row -> KnowledgeResponse.from(row, money)).toList(),
                result.total(), result.page(), result.size());
    }

    @Override
    @Transactional(readOnly = true)
    public KnowledgeResponse get(long id) {
        access.requirePage("productkb");
        return KnowledgeResponse.from(require(id), access.canSeeAmount());
    }

    @Override
    @Transactional
    public KnowledgeResponse create(KnowledgeRequest request) {
        access.requireCap("edit");
        validator.validate(request);
        String actor = access.current().email();
        long id = repository.insert(model(0, request, actor), actor);
        activity.record("create", "kb", Long.toString(id), "Create Knowledge");
        return KnowledgeResponse.from(require(id), access.canSeeAmount());
    }

    @Override
    @Transactional
    public KnowledgeResponse update(long id, KnowledgeRequest request) {
        access.requireCap("edit");
        validator.validate(request);
        require(id);
        repository.update(id, model(id, request, access.current().email()));
        activity.record("update", "kb", Long.toString(id), "Update Knowledge");
        return KnowledgeResponse.from(require(id), access.canSeeAmount());
    }

    private Knowledge require(long id) {
        return repository.findById(id).orElseThrow(() -> new NotFoundException("Knowledge not found"));
    }

    private Knowledge model(long id, KnowledgeRequest request, String actor) {
        return new Knowledge(id, com.laconic.hongta.common.Db.blankToNull(request.categoryName()), request.question().trim(), com.laconic.hongta.common.Db.blankToNull(request.answer()), null, actor);
    }
}
