package com.laconic.hongta.project.validation;

import com.laconic.hongta.common.BusinessException;
import com.laconic.hongta.common.Db;
import com.laconic.hongta.common.HongtaConstants;
import com.laconic.hongta.project.dto.request.ProjectRequest;
import org.springframework.stereotype.Component;

@Component
public class ProjectValidator {
    public void validate(ProjectRequest request) {
        if (Db.blankToNull(request.customerName()) == null && Db.blankToNull(request.customerCode()) == null && Db.blankToNull(request.eoNo()) == null) {
            throw new BusinessException("Customer or document number is required");
        }
        if (request.orderType() != null && !request.orderType().isBlank() && !HongtaConstants.ORDER_TYPES.contains(request.orderType())) {
            throw new BusinessException("Unknown order type");
        }
        validateStage(request.currentStage());
    }

    public void validateStage(String stage) {
        if (stage != null && !stage.isBlank() && !HongtaConstants.STAGES.contains(stage)) {
            throw new BusinessException("Unknown stage " + stage);
        }
    }

    public void validateClose(String status) {
        if (!HongtaConstants.CLOSE_STATUSES.contains(status)) {
            throw new BusinessException("Unknown close status");
        }
    }
}
