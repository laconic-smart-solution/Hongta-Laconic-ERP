package com.laconic.hongta.prodboard.web;
import com.laconic.hongta.common.ApiResponse; import com.laconic.hongta.prodboard.dto.request.ReleaseRequest; import com.laconic.hongta.prodboard.dto.request.ShotRequest; import com.laconic.hongta.prodboard.dto.response.ProdTaskResponse; import com.laconic.hongta.prodboard.service.ProdBoardService;
import jakarta.validation.Valid; import java.util.List; import org.springframework.web.bind.annotation.*;
@RestController @RequestMapping("/api/v1/prodboard")
public class ProdBoardController {
    private final ProdBoardService prodBoardService; public ProdBoardController(ProdBoardService prodBoardService) { this.prodBoardService = prodBoardService; }
    @GetMapping public ApiResponse<List<ProdTaskResponse>> list(@RequestParam(required = false) String status) { return ApiResponse.ok(prodBoardService.list(status)); }
    @PostMapping("/release") public ApiResponse<Void> release(@Valid @RequestBody ReleaseRequest request) { prodBoardService.release(request); return ApiResponse.ok(null); }
    @PostMapping("/{id}/start") public ApiResponse<ProdTaskResponse> start(@PathVariable long id) { return ApiResponse.ok(prodBoardService.start(id)); }
    @PostMapping("/{id}/finish") public ApiResponse<ProdTaskResponse> finish(@PathVariable long id) { return ApiResponse.ok(prodBoardService.finish(id)); }
    @PostMapping("/shots") public ApiResponse<Long> shot(@Valid @RequestBody ShotRequest request) { return ApiResponse.ok(prodBoardService.addShot(request)); }
}
