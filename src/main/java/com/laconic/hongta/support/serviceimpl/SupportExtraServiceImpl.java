package com.laconic.hongta.support.serviceimpl;
import com.laconic.hongta.common.AccessGuard; import com.laconic.hongta.support.model.QrJob; import com.laconic.hongta.support.repository.SupportExtraRepository; import com.laconic.hongta.support.service.SupportExtraService;
import java.util.List; import org.springframework.stereotype.Service; import org.springframework.transaction.annotation.Transactional;
@Service public class SupportExtraServiceImpl implements SupportExtraService {
    private final SupportExtraRepository extras; private final AccessGuard access;
    public SupportExtraServiceImpl(SupportExtraRepository extras, AccessGuard access) { this.extras = extras; this.access = access; }
    @Transactional public long addQr(Long projectId, String qrCode, String note) { access.requirePage("qtrriv"); return extras.addQr(projectId, qrCode, note); }
    @Transactional(readOnly = true) public List<QrJob> qrJobs() { access.requirePage("qtrriv"); return extras.qrJobs(); }
    @Transactional public long addMobile(String device) { var user = access.current(); if (!user.hasCap("allowMobile") && !user.admin()) throw new com.laconic.hongta.common.ForbiddenException("Mobile use is not allowed"); return extras.addMobile(user.email(), device); }
}
