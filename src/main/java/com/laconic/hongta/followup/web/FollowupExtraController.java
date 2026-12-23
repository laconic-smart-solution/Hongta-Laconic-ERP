package com.laconic.hongta.followup.web;
import com.laconic.hongta.common.ApiResponse; import com.laconic.hongta.followup.model.CreditWait; import com.laconic.hongta.followup.model.MailTrack; import com.laconic.hongta.followup.service.FollowupExtraService;
import java.math.BigDecimal; import java.util.List; import org.springframework.web.bind.annotation.*;
@RestController
public class FollowupExtraController {
    private final FollowupExtraService extras; public FollowupExtraController(FollowupExtraService extras) { this.extras = extras; }
    @GetMapping("/api/v1/followups/mail") public ApiResponse<List<MailTrack>> mails(@RequestParam(defaultValue = "true") boolean openOnly) { return ApiResponse.ok(extras.mails(openOnly)); }
    @PostMapping("/api/v1/followups/mail") public ApiResponse<Long> addMail(@RequestParam(required = false) Long projectId, @RequestParam String mailType, @RequestParam(required = false) String note) { return ApiResponse.ok(extras.addMail(projectId, mailType, note)); }
    @PostMapping("/api/v1/followups/mail/{id}/resolve") public ApiResponse<Void> resolve(@PathVariable long id) { extras.resolveMail(id); return ApiResponse.ok(null); }
    @GetMapping("/api/v1/followups/credit-notes") public ApiResponse<List<CreditWait>> credits() { return ApiResponse.ok(extras.credits(true)); }
    @PostMapping("/api/v1/followups/credit-notes") public ApiResponse<Long> addCredit(@RequestParam(required = false) Long projectId, @RequestParam(required = false) String docNo, @RequestParam(required = false) BigDecimal amount, @RequestParam(required = false) String note) { return ApiResponse.ok(extras.addCredit(projectId, docNo, amount, note)); }
}
