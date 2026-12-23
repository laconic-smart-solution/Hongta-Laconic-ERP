package com.laconic.hongta.owner.web;
import com.laconic.hongta.common.ApiResponse; import com.laconic.hongta.owner.dto.request.OwnerRequest; import com.laconic.hongta.owner.dto.response.OwnerResponse; import com.laconic.hongta.owner.service.OwnerService;
import jakarta.validation.Valid; import java.util.List; import org.springframework.web.bind.annotation.*;
@RestController @RequestMapping("/api/v1/owners")
public class OwnerController {
    private final OwnerService ownerService; public OwnerController(OwnerService ownerService) { this.ownerService = ownerService; }
    @GetMapping public ApiResponse<List<OwnerResponse>> list(@RequestParam long orderId) { return ApiResponse.ok(ownerService.list(orderId)); }
    @PutMapping public ApiResponse<List<OwnerResponse>> save(@Valid @RequestBody OwnerRequest request) { return ApiResponse.ok(ownerService.save(request)); }
}
