package com.laconic.hongta.petty.web;
import com.laconic.hongta.common.ApiResponse; import com.laconic.hongta.common.PageResponse; import com.laconic.hongta.petty.dto.request.PettyNoteRequest; import com.laconic.hongta.petty.dto.request.PettyPayRequest; import com.laconic.hongta.petty.dto.request.PettyRequest; import com.laconic.hongta.petty.dto.response.PettyResponse; import com.laconic.hongta.petty.service.PettyService;
import jakarta.validation.Valid; import org.springframework.web.bind.annotation.*;
@RestController @RequestMapping("/api/v1/petty")
public class PettyController {
    private final PettyService pettyService; public PettyController(PettyService pettyService) { this.pettyService = pettyService; }
    @GetMapping public ApiResponse<PageResponse<PettyResponse>> list(@RequestParam(required = false) String q, @RequestParam(defaultValue = "1") int page, @RequestParam(defaultValue = "20") int size) { return ApiResponse.ok(pettyService.search(q, page, size)); }
    @PostMapping public ApiResponse<PettyResponse> create(@Valid @RequestBody PettyRequest request) { return ApiResponse.ok(pettyService.create(request)); }
    @PostMapping("/{id}/approve") public ApiResponse<PettyResponse> approve(@PathVariable long id) { return ApiResponse.ok(pettyService.approve(id)); }
    @PostMapping("/{id}/pay") public ApiResponse<PettyResponse> pay(@PathVariable long id, @Valid @RequestBody PettyPayRequest request) { return ApiResponse.ok(pettyService.pay(id, request)); }
    @PostMapping("/{id}/express") public ApiResponse<PettyResponse> express(@PathVariable long id, @Valid @RequestBody PettyNoteRequest request) { return ApiResponse.ok(pettyService.express(id, request)); }
    @PostMapping("/{id}/clear") public ApiResponse<PettyResponse> clear(@PathVariable long id, @Valid @RequestBody PettyNoteRequest request) { return ApiResponse.ok(pettyService.clear(id, request)); }
    @PostMapping("/{id}/reject") public ApiResponse<PettyResponse> reject(@PathVariable long id) { return ApiResponse.ok(pettyService.reject(id)); }
}
