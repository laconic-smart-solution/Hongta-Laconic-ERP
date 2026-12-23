package com.laconic.hongta.followup.service;
import com.laconic.hongta.followup.model.CreditWait; import com.laconic.hongta.followup.model.MailTrack; import java.math.BigDecimal; import java.util.List;
public interface FollowupExtraService { List<MailTrack> mails(boolean openOnly); long addMail(Long projectId, String mailType, String note); void resolveMail(long id); List<CreditWait> credits(boolean showMoney); long addCredit(Long projectId, String docNo, BigDecimal amount, String note); }
