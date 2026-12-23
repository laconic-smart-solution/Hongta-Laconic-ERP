package com.laconic.hongta.warehouse.web;
import com.laconic.hongta.common.ApiResponse; import com.laconic.hongta.common.PageResponse; import com.laconic.hongta.warehouse.dto.request.StockItemRequest; import com.laconic.hongta.warehouse.dto.request.StockMoveRequest; import com.laconic.hongta.warehouse.dto.response.StockItemResponse; import com.laconic.hongta.warehouse.dto.response.StockMoveResponse; import com.laconic.hongta.warehouse.service.WarehouseService;
import jakarta.validation.Valid; import java.math.BigDecimal; import java.util.List; import org.springframework.web.bind.annotation.*;
@RestController @RequestMapping("/api/v1/warehouse")
public class WarehouseController {
    private final WarehouseService warehouseService; public WarehouseController(WarehouseService warehouseService) { this.warehouseService = warehouseService; }
    @GetMapping("/items") public ApiResponse<PageResponse<StockItemResponse>> items(@RequestParam(required = false) String q, @RequestParam(defaultValue = "1") int page, @RequestParam(defaultValue = "20") int size) { return ApiResponse.ok(warehouseService.search(q, page, size)); }
    @PostMapping("/items") public ApiResponse<StockItemResponse> create(@Valid @RequestBody StockItemRequest request) { return ApiResponse.ok(warehouseService.createItem(request)); }
    @PostMapping("/receive") public ApiResponse<StockMoveResponse> receive(@Valid @RequestBody StockMoveRequest request) { return ApiResponse.ok(warehouseService.receive(request)); }
    @PostMapping("/issue") public ApiResponse<StockMoveResponse> issue(@Valid @RequestBody StockMoveRequest request) { return ApiResponse.ok(warehouseService.issue(request)); }
    @PostMapping("/moves/{id}/approve") public ApiResponse<StockMoveResponse> approve(@PathVariable long id) { return ApiResponse.ok(warehouseService.approve(id)); }
    @PostMapping("/moves/{id}/approve2") public ApiResponse<StockMoveResponse> approve2(@PathVariable long id) { return ApiResponse.ok(warehouseService.approveSecond(id)); }
    @GetMapping("/items/{id}/trace") public ApiResponse<List<StockMoveResponse>> trace(@PathVariable long id) { return ApiResponse.ok(warehouseService.trace(id)); }
    @GetMapping("/idle") public ApiResponse<List<StockItemResponse>> idle() { return ApiResponse.ok(warehouseService.idle()); }
    @PostMapping("/jobs") public ApiResponse<Long> job(@RequestParam long itemId, @RequestParam(required = false) String eoNo, @RequestParam BigDecimal qty) { return ApiResponse.ok(warehouseService.openJob(itemId, eoNo, qty)); }
}
