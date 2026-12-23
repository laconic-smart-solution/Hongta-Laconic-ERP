package com.laconic.hongta.product.web;
import com.laconic.hongta.common.ApiResponse; import com.laconic.hongta.common.PageResponse; import com.laconic.hongta.product.dto.request.ProductRequest; import com.laconic.hongta.product.dto.response.ProductResponse; import com.laconic.hongta.product.service.ProductService;
import jakarta.validation.Valid; import org.springframework.web.bind.annotation.*;
@RestController @RequestMapping("/api/v1/products")
public class ProductController {
    private final ProductService productService; public ProductController(ProductService productService) { this.productService = productService; }
    @GetMapping public ApiResponse<PageResponse<ProductResponse>> list(@RequestParam(required = false) String q, @RequestParam(defaultValue = "1") int page, @RequestParam(defaultValue = "20") int size) { return ApiResponse.ok(productService.search(q, page, size)); }
    @GetMapping("/{id}") public ApiResponse<ProductResponse> get(@PathVariable long id) { return ApiResponse.ok(productService.get(id)); }
    @PostMapping public ApiResponse<ProductResponse> create(@Valid @RequestBody ProductRequest request) { return ApiResponse.ok(productService.create(request)); }
    @PutMapping("/{id}") public ApiResponse<ProductResponse> update(@PathVariable long id, @Valid @RequestBody ProductRequest request) { return ApiResponse.ok(productService.update(id, request)); }
}
