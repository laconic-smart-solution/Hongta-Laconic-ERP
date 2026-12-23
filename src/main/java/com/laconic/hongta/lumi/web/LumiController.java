package com.laconic.hongta.lumi.web;

import com.laconic.hongta.lumi.serviceimpl.LumiAccService;
import com.laconic.hongta.lumi.serviceimpl.LumiLogService;
import com.laconic.hongta.lumi.serviceimpl.LumiMailService;
import com.laconic.hongta.lumi.serviceimpl.LumiReadonlyService;
import com.laconic.hongta.lumi.serviceimpl.LumiReportService;
import jakarta.servlet.http.HttpServletRequest;
import java.io.IOException;
import java.util.Map;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/lumi")
public class LumiController {

    private final LumiLogService logs;
    private final LumiReadonlyService readonly;
    private final LumiMailService mail;
    private final LumiReportService reports;
    private final LumiAccService acc;

    public LumiController(LumiLogService logs, LumiReadonlyService readonly, LumiMailService mail,
                          LumiReportService reports, LumiAccService acc) {
        this.logs = logs;
        this.readonly = readonly;
        this.mail = mail;
        this.reports = reports;
        this.acc = acc;
    }

    @PostMapping("/line/log")
    public ResponseEntity<String> lineLog(HttpServletRequest request) throws IOException {
        String result = logs.webhook(request.getInputStream().readAllBytes(), request.getHeader("x-line-signature"));
        return status(result);
    }

    @PostMapping("/line/webhook")
    public ResponseEntity<String> lineAcc(HttpServletRequest request) throws IOException {
        String result = acc.webhook(request.getInputStream().readAllBytes(), request.getHeader("x-line-signature"));
        return status(result);
    }

    @GetMapping("/chat-log")
    public ResponseEntity<Map<String, Object>> chatLog(
            @RequestHeader(value = "Authorization", required = false) String authorization,
            @RequestParam(required = false) String since,
            @RequestParam(required = false) String until,
            @RequestParam(required = false) Integer limit,
            HttpServletRequest request) {
        Map<String, Object> body = readonly.read(authorization, since, until, limit, request.getRemoteAddr());
        int status = Boolean.FALSE.equals(body.get("ok")) ? ("unauthorized".equals(body.get("error")) ? 401 : 400) : 200;
        if ("disabled".equals(body.get("error"))) {
            status = 503;
        }
        return ResponseEntity.status(status).body(body);
    }

    @PostMapping("/mail/ingest")
    public ResponseEntity<Map<String, Object>> mail(
            @RequestHeader(value = "x-mail-secret", required = false) String secret,
            @RequestBody Map<String, Object> body) {
        Map<String, Object> result = mail.ingest(secret, body);
        return ResponseEntity.status("bad secret".equals(result.get("error")) ? 403 : 200).body(result);
    }

    @PostMapping("/report/daily")
    public ResponseEntity<Map<String, Object>> report(
            @RequestHeader(value = "x-mail-secret", required = false) String secret,
            @RequestBody(required = false) Map<String, Object> body) {
        boolean force = body != null && Boolean.TRUE.equals(body.get("force"));
        Map<String, Object> result = reports.poke(secret, force);
        return ResponseEntity.status("bad secret".equals(result.get("error")) ? 403 : 200).body(result);
    }

    private static ResponseEntity<String> status(String result) {
        return "bad signature".equals(result) ? ResponseEntity.status(403).body(result) : ResponseEntity.ok(result);
    }
}
