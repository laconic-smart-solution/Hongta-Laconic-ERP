package com.laconic.hongta.phase2.accounting;

import com.laconic.hongta.common.ApiResponse;
import java.util.Map;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/accounting")
public class AccountingController {

    private final AccountingService service;

    public AccountingController(AccountingService service) {
        this.service = service;
    }

    @PutMapping("/invoices/{id}")
    public ApiResponse<Map<String, Object>> saveInvoice(@PathVariable String id, @RequestBody Map<String, Object> body) {
        body.put("id", id);
        return ApiResponse.ok(service.saveInvoice(body));
    }

    @PostMapping("/invoices")
    public ApiResponse<Map<String, Object>> createInvoice(@RequestBody Map<String, Object> body) {
        return ApiResponse.ok(service.saveInvoice(body));
    }

    @GetMapping("/invoices/{id}")
    public ApiResponse<Map<String, Object>> getInvoice(@PathVariable String id) {
        return ApiResponse.ok(service.getInvoice(id));
    }

    @PutMapping("/settlements/{id}")
    public ApiResponse<Map<String, Object>> saveSettlement(@PathVariable String id, @RequestBody Map<String, Object> body) {
        body.put("id", id);
        return ApiResponse.ok(service.saveSettlement(body));
    }

    @PostMapping("/settlements")
    public ApiResponse<Map<String, Object>> createSettlement(@RequestBody Map<String, Object> body) {
        return ApiResponse.ok(service.saveSettlement(body));
    }

    @GetMapping("/settlements/{id}")
    public ApiResponse<Map<String, Object>> getSettlement(@PathVariable String id) {
        return ApiResponse.ok(service.getSettlement(id));
    }
}
