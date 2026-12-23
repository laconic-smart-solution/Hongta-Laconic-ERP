package com.laconic.hongta.product.service;
import com.laconic.hongta.common.PageResponse; import com.laconic.hongta.product.dto.request.ProductRequest; import com.laconic.hongta.product.dto.response.ProductResponse;
public interface ProductService { PageResponse<ProductResponse> search(String query, int page, int size); ProductResponse get(long id); ProductResponse create(ProductRequest request); ProductResponse update(long id, ProductRequest request); }
