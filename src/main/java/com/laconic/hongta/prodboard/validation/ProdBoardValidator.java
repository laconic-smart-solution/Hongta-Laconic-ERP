package com.laconic.hongta.prodboard.validation;
import com.laconic.hongta.common.BusinessException; import com.laconic.hongta.prodboard.dto.request.ShotRequest;
import org.springframework.stereotype.Component;
@Component public class ProdBoardValidator { public void validateShot(ShotRequest request) { if (!request.fileUrl().startsWith("http")) throw new BusinessException("fileUrl must be an http link"); } }
