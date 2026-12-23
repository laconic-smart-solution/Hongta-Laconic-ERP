package com.laconic.hongta.subcontractor.serviceimpl;

import com.laconic.hongta.activity.service.ActivityService;
import com.laconic.hongta.common.AccessGuard;
import com.laconic.hongta.common.Db;
import com.laconic.hongta.common.NotFoundException;
import com.laconic.hongta.common.PageResponse;
import com.laconic.hongta.subcontractor.dto.request.SubcontractorRequest;
import com.laconic.hongta.subcontractor.dto.response.SubcontractorResponse;
import com.laconic.hongta.subcontractor.model.Subcontractor;
import com.laconic.hongta.subcontractor.repository.SubcontractorRepository;
import com.laconic.hongta.subcontractor.service.SubcontractorService;
import com.laconic.hongta.subcontractor.validation.SubcontractorValidator;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class SubcontractorServiceImpl implements SubcontractorService {

    private final SubcontractorRepository repository;
    private final SubcontractorValidator validator;
    private final AccessGuard access;
    private final ActivityService activity;

    public SubcontractorServiceImpl(SubcontractorRepository repository, SubcontractorValidator validator, AccessGuard access, ActivityService activity) {
        this.repository = repository;
        this.validator = validator;
        this.access = access;
        this.activity = activity;
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<SubcontractorResponse> search(String query, int page, int size) {
        access.requirePage("subcontractors");
        boolean money = access.canSeeAmount();
        var result = repository.search(Db.blankToNull(query), page, size);
        return new PageResponse<>(result.items().stream().map(row -> SubcontractorResponse.from(row, money)).toList(),
                result.total(), result.page(), result.size());
    }

    @Override
    @Transactional(readOnly = true)
    public SubcontractorResponse get(long id) {
        access.requirePage("subcontractors");
        return SubcontractorResponse.from(require(id), access.canSeeAmount());
    }

    @Override
    @Transactional
    public SubcontractorResponse create(SubcontractorRequest request) {
        access.requireCap("manageInstallers");
        validator.validate(request);
        String actor = access.current().email();
        long id = repository.insert(model(0, request, actor), actor);
        activity.record("create", "subcontractor", Long.toString(id), "Create Subcontractor");
        return SubcontractorResponse.from(require(id), access.canSeeAmount());
    }

    @Override
    @Transactional
    public SubcontractorResponse update(long id, SubcontractorRequest request) {
        access.requireCap("manageInstallers");
        validator.validate(request);
        require(id);
        repository.update(id, model(id, request, access.current().email()));
        activity.record("update", "subcontractor", Long.toString(id), "Update Subcontractor");
        return SubcontractorResponse.from(require(id), access.canSeeAmount());
    }

    private Subcontractor require(long id) {
        return repository.findById(id).orElseThrow(() -> new NotFoundException("Subcontractor not found"));
    }

    private Subcontractor model(long id, SubcontractorRequest request, String actor) {
        return new Subcontractor(id, request.subName().trim(), com.laconic.hongta.common.Db.blankToNull(request.phone()), com.laconic.hongta.common.Db.blankToNull(request.zoneName()), com.laconic.hongta.common.Db.blankToNull(request.notes()), com.laconic.hongta.common.Db.blankToNull(request.sourceText()), com.laconic.hongta.common.Db.blankToNull(request.activeFlag()), null, actor);
    }
}
