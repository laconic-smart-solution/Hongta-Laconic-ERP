package com.laconic.hongta.support.web;
import com.laconic.hongta.common.ApiResponse; import com.laconic.hongta.support.model.QrJob; import com.laconic.hongta.support.service.SupportExtraService;
import java.util.List; import org.springframework.web.bind.annotation.*;
@RestController
public class SupportExtraController {
    private final SupportExtraService extras; public SupportExtraController(SupportExtraService extras) { this.extras = extras; }
    @GetMapping("/api/v1/qr-jobs") public ApiResponse<List<QrJob>> qr() { return ApiResponse.ok(extras.qrJobs()); }
    @PostMapping("/api/v1/qr-jobs") public ApiResponse<Long> addQr(@RequestParam(required = false) Long projectId, @RequestParam(required = false) String qrCode, @RequestParam(required = false) String note) { return ApiResponse.ok(extras.addQr(projectId, qrCode, note)); }
    @PostMapping("/api/v1/mobile-usage") public ApiResponse<Long> mobile(@RequestParam(required = false) String device) { return ApiResponse.ok(extras.addMobile(device)); }
}
