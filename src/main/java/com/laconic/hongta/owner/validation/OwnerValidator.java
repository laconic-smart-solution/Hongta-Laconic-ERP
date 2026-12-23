package com.laconic.hongta.owner.validation;
import com.laconic.hongta.common.BusinessException; import com.laconic.hongta.common.HongtaConstants; import com.laconic.hongta.owner.dto.request.OwnerRequest;
import org.springframework.stereotype.Component;
@Component public class OwnerValidator { public void validate(OwnerRequest request) { if (!HongtaConstants.OWNER_STAGES.contains(request.stageCode())) throw new BusinessException("stageCode must be QT, SO, AI, CAPEX, IV, BI, or RE"); } }
