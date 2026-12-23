package com.laconic.hongta.petty.serviceimpl;
import com.laconic.hongta.activity.service.ActivityService; import com.laconic.hongta.common.AccessGuard; import com.laconic.hongta.common.BusinessException; import com.laconic.hongta.common.Db; import com.laconic.hongta.common.NotFoundException; import com.laconic.hongta.common.PageResponse;
import com.laconic.hongta.petty.dto.request.PettyNoteRequest; import com.laconic.hongta.petty.dto.request.PettyPayRequest; import com.laconic.hongta.petty.dto.request.PettyRequest; import com.laconic.hongta.petty.dto.response.PettyResponse; import com.laconic.hongta.petty.model.PettyCash; import com.laconic.hongta.petty.repository.PettyRepository; import com.laconic.hongta.petty.service.PettyService; import com.laconic.hongta.petty.validation.PettyValidator;
import org.springframework.stereotype.Service; import org.springframework.transaction.annotation.Transactional;
@Service public class PettyServiceImpl implements PettyService {
    private final PettyRepository petty; private final PettyValidator validator; private final AccessGuard access; private final ActivityService activity;
    public PettyServiceImpl(PettyRepository petty, PettyValidator validator, AccessGuard access, ActivityService activity) { this.petty = petty; this.validator = validator; this.access = access; this.activity = activity; }
    @Transactional(readOnly = true) public PageResponse<PettyResponse> search(String query, int page, int size) {
        access.requirePage("petty");
        String requester = access.current().hasCap("pettyPay") || access.current().admin() ? null : access.current().email();
        boolean money = access.canSeeAmount() || access.current().hasCap("pettyPay");
        var result = petty.search(Db.blankToNull(query), requester, page, size);
        return new PageResponse<>(result.items().stream().map(row -> PettyResponse.from(row, money)).toList(), result.total(), result.page(), result.size());
    }
    @Transactional public PettyResponse create(PettyRequest request) { access.requirePage("petty"); validator.validate(request); long id = petty.insert(new PettyCash(0, request.linkId(), null, request.deptCode().trim(), request.amount(), request.purpose().trim(), "REQUESTED", access.current().email(), null, null, null, null, null, null)); activity.record("create", "petty", Long.toString(id), request.purpose()); return view(id); }
    @Transactional public PettyResponse approve(long id) { access.requireCap("pettyApprove"); PettyCash row = require(id); if (!access.current().admin() && !access.current().inDept(row.deptCode())) throw new BusinessException("Approve only your own department"); if (!"REQUESTED".equals(row.statusCode())) throw new BusinessException("Request is not waiting for approval"); petty.updateStatus(id, "DEPT_APPROVED", "APPROVED_BY", access.current().email()); return view(id); }
    @Transactional public PettyResponse pay(long id, PettyPayRequest request) { access.requireCap("pettyPay"); PettyCash row = require(id); if (!"DEPT_APPROVED".equals(row.statusCode())) throw new BusinessException("Department approval is required before payment"); petty.updateStatus(id, "PAID", "PAID_BY", access.current().email()); petty.setSlip(id, request.slipUrl().trim()); return view(id); }
    @Transactional public PettyResponse express(long id, PettyNoteRequest request) { access.requireCap("pettyDoc"); require(id); petty.setExpress(id, request.note().trim()); return view(id); }
    @Transactional public PettyResponse clear(long id, PettyNoteRequest request) { access.requireAnyCap("pettyPay", "edit"); PettyCash row = require(id); if (!"PAID".equals(row.statusCode())) throw new BusinessException("Only a paid request can be cleared"); petty.setClear(id, request.note().trim(), access.current().email()); return view(id); }
    @Transactional public PettyResponse reject(long id) { access.requireAnyCap("pettyApprove", "pettyPay"); require(id); petty.updateStatus(id, "REJECTED", "STATUS", access.current().email()); return view(id); }
    private PettyCash require(long id) { return petty.find(id).orElseThrow(() -> new NotFoundException("Petty cash request not found")); }
    private PettyResponse view(long id) { return PettyResponse.from(require(id), true); }
}
