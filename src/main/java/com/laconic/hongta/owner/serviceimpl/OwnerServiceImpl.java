package com.laconic.hongta.owner.serviceimpl;
import com.laconic.hongta.common.AccessGuard; import com.laconic.hongta.common.BusinessException; import com.laconic.hongta.owner.dto.request.OwnerRequest; import com.laconic.hongta.owner.dto.response.OwnerResponse; import com.laconic.hongta.owner.repository.OwnerRepository; import com.laconic.hongta.owner.service.OwnerService; import com.laconic.hongta.owner.validation.OwnerValidator;
import java.util.List; import org.springframework.stereotype.Service; import org.springframework.transaction.annotation.Transactional;
@Service public class OwnerServiceImpl implements OwnerService {
    private final OwnerRepository owners; private final OwnerValidator validator; private final AccessGuard access;
    public OwnerServiceImpl(OwnerRepository owners, OwnerValidator validator, AccessGuard access) { this.owners = owners; this.validator = validator; this.access = access; }
    @Transactional(readOnly = true) public List<OwnerResponse> list(long orderId) { access.current(); return owners.list(orderId).stream().map(OwnerResponse::from).toList(); }
    @Transactional public List<OwnerResponse> save(OwnerRequest request) { access.requireCap("edit"); validator.validate(request); if (!owners.orderExists(request.orderId())) throw new BusinessException("ERP order does not exist. Link an SO before assigning an owner."); owners.upsert(request.orderId(), request.stageCode(), request.employeeId(), request.employeeName().trim()); return list(request.orderId()); }
}
