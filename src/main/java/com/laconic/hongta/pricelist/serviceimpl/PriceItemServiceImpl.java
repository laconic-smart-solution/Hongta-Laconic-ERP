package com.laconic.hongta.pricelist.serviceimpl;

import com.laconic.hongta.activity.service.ActivityService;
import com.laconic.hongta.common.AccessGuard;
import com.laconic.hongta.common.Db;
import com.laconic.hongta.common.NotFoundException;
import com.laconic.hongta.common.PageResponse;
import com.laconic.hongta.pricelist.dto.request.PriceItemRequest;
import com.laconic.hongta.pricelist.dto.response.PriceItemResponse;
import com.laconic.hongta.pricelist.model.PriceItem;
import com.laconic.hongta.pricelist.repository.PriceItemRepository;
import com.laconic.hongta.pricelist.service.PriceItemService;
import com.laconic.hongta.pricelist.validation.PriceItemValidator;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class PriceItemServiceImpl implements PriceItemService {

    private final PriceItemRepository repository;
    private final PriceItemValidator validator;
    private final AccessGuard access;
    private final ActivityService activity;

    public PriceItemServiceImpl(PriceItemRepository repository, PriceItemValidator validator, AccessGuard access, ActivityService activity) {
        this.repository = repository;
        this.validator = validator;
        this.access = access;
        this.activity = activity;
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<PriceItemResponse> search(String query, int page, int size) {
        access.requirePage("pricelist");
        boolean money = access.canSeeAmount();
        var result = repository.search(Db.blankToNull(query), page, size);
        return new PageResponse<>(result.items().stream().map(row -> PriceItemResponse.from(row, money)).toList(),
                result.total(), result.page(), result.size());
    }

    @Override
    @Transactional(readOnly = true)
    public PriceItemResponse get(long id) {
        access.requirePage("pricelist");
        return PriceItemResponse.from(require(id), access.canSeeAmount());
    }

    @Override
    @Transactional
    public PriceItemResponse create(PriceItemRequest request) {
        access.requireCap("editAmount");
        validator.validate(request);
        String actor = access.current().email();
        long id = repository.insert(model(0, request, actor), actor);
        activity.record("create", "pricelist", Long.toString(id), "Create PriceItem");
        return PriceItemResponse.from(require(id), access.canSeeAmount());
    }

    @Override
    @Transactional
    public PriceItemResponse update(long id, PriceItemRequest request) {
        access.requireCap("editAmount");
        validator.validate(request);
        require(id);
        repository.update(id, model(id, request, access.current().email()));
        activity.record("update", "pricelist", Long.toString(id), "Update PriceItem");
        return PriceItemResponse.from(require(id), access.canSeeAmount());
    }

    private PriceItem require(long id) {
        return repository.findById(id).orElseThrow(() -> new NotFoundException("PriceItem not found"));
    }

    private PriceItem model(long id, PriceItemRequest request, String actor) {
        return new PriceItem(id, com.laconic.hongta.common.Db.blankToNull(request.brandName()), request.itemName().trim(), com.laconic.hongta.common.Db.blankToNull(request.sizeText()), request.signPrice(), request.installPrice(), com.laconic.hongta.common.Db.blankToNull(request.unitName()), com.laconic.hongta.common.Db.blankToNull(request.note()), null);
    }
}
