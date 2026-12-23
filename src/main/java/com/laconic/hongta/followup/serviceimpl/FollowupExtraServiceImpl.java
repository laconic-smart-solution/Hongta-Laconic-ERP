package com.laconic.hongta.followup.serviceimpl;
import com.laconic.hongta.common.AccessGuard; import com.laconic.hongta.common.BusinessException; import com.laconic.hongta.followup.model.CreditWait; import com.laconic.hongta.followup.model.MailTrack; import com.laconic.hongta.followup.repository.FollowupExtraRepository; import com.laconic.hongta.followup.service.FollowupExtraService;
import java.math.BigDecimal; import java.util.List; import org.springframework.stereotype.Service; import org.springframework.transaction.annotation.Transactional;
@Service public class FollowupExtraServiceImpl implements FollowupExtraService {
    private final FollowupExtraRepository extras; private final AccessGuard access;
    public FollowupExtraServiceImpl(FollowupExtraRepository extras, AccessGuard access) { this.extras = extras; this.access = access; }
    @Transactional(readOnly = true) public List<MailTrack> mails(boolean openOnly) { access.requirePage("followups"); return extras.mails(openOnly); }
    @Transactional public long addMail(Long projectId, String mailType, String note) { access.requireCap("edit"); if (mailType == null || mailType.isBlank()) throw new BusinessException("Mail type is required"); return extras.addMail(projectId, mailType.trim(), note); }
    @Transactional public void resolveMail(long id) { access.requireCap("edit"); extras.resolveMail(id); }
    @Transactional(readOnly = true) public List<CreditWait> credits(boolean showMoney) { access.requirePage("followups"); if (access.canSeeAmount()) return extras.credits(); return extras.credits().stream().map(row -> new CreditWait(row.waitId(), row.projectId(), row.docNo(), null, row.statusCode(), row.note(), row.createdAt())).toList(); }
    @Transactional public long addCredit(Long projectId, String docNo, BigDecimal amount, String note) { access.requireCap("editAmount"); return extras.addCredit(projectId, docNo, amount, note); }
}
