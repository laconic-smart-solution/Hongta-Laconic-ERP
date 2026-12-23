package com.laconic.hongta.installer.serviceimpl;

import com.laconic.hongta.activity.service.ActivityService;
import com.laconic.hongta.common.AccessGuard;
import com.laconic.hongta.common.Db;
import com.laconic.hongta.common.NotFoundException;
import com.laconic.hongta.common.PageResponse;
import com.laconic.hongta.installer.dto.request.InstallerRequest;
import com.laconic.hongta.installer.dto.response.InstallerResponse;
import com.laconic.hongta.installer.model.Installer;
import com.laconic.hongta.installer.repository.InstallerRepository;
import com.laconic.hongta.installer.service.InstallerService;
import com.laconic.hongta.installer.validation.InstallerValidator;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class InstallerServiceImpl implements InstallerService {

    private final InstallerRepository repository;
    private final InstallerValidator validator;
    private final AccessGuard access;
    private final ActivityService activity;

    public InstallerServiceImpl(InstallerRepository repository, InstallerValidator validator, AccessGuard access, ActivityService activity) {
        this.repository = repository;
        this.validator = validator;
        this.access = access;
        this.activity = activity;
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<InstallerResponse> search(String query, int page, int size) {
        access.requirePage("installers");
        boolean money = access.canSeeAmount();
        var result = repository.search(Db.blankToNull(query), page, size);
        return new PageResponse<>(result.items().stream().map(row -> InstallerResponse.from(row, money)).toList(),
                result.total(), result.page(), result.size());
    }

    @Override
    @Transactional(readOnly = true)
    public InstallerResponse get(long id) {
        access.requirePage("installers");
        return InstallerResponse.from(require(id), access.canSeeAmount());
    }

    @Override
    @Transactional
    public InstallerResponse create(InstallerRequest request) {
        access.requireCap("manageInstallers");
        validator.validate(request);
        String actor = access.current().email();
        long id = repository.insert(model(0, request, actor), actor);
        activity.record("create", "installer", Long.toString(id), "Create Installer");
        return InstallerResponse.from(require(id), access.canSeeAmount());
    }

    @Override
    @Transactional
    public InstallerResponse update(long id, InstallerRequest request) {
        access.requireCap("manageInstallers");
        validator.validate(request);
        require(id);
        repository.update(id, model(id, request, access.current().email()));
        activity.record("update", "installer", Long.toString(id), "Update Installer");
        return InstallerResponse.from(require(id), access.canSeeAmount());
    }

    private Installer require(long id) {
        return repository.findById(id).orElseThrow(() -> new NotFoundException("Installer not found"));
    }

    private Installer model(long id, InstallerRequest request, String actor) {
        return new Installer(id, request.installerName().trim(), com.laconic.hongta.common.Db.blankToNull(request.phone()), com.laconic.hongta.common.Db.blankToNull(request.lineId()), com.laconic.hongta.common.Db.blankToNull(request.zoneName()), request.feeAmount(), com.laconic.hongta.common.Db.blankToNull(request.notes()), com.laconic.hongta.common.Db.blankToNull(request.activeFlag()), null, actor);
    }
}
