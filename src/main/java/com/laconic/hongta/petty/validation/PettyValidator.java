package com.laconic.hongta.petty.validation;
import com.laconic.hongta.common.BusinessException; import com.laconic.hongta.petty.dto.request.PettyRequest;
import org.springframework.stereotype.Component;
@Component public class PettyValidator { public void validate(PettyRequest request) { if (request.amount().signum() <= 0) throw new BusinessException("Amount must be greater than zero"); } }
