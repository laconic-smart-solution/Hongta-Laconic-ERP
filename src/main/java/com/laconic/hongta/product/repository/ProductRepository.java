package com.laconic.hongta.product.repository;
import com.laconic.hongta.common.PageResult; import com.laconic.hongta.product.model.Product; import com.laconic.hongta.product.model.ProductStep; import java.util.List; import java.util.Optional;
public interface ProductRepository { PageResult<Product> search(String query, int page, int size); Optional<Product> find(long id); long insert(Product row, String actor); void update(Product row); void replaceSteps(long productId, List<ProductStep> steps); List<ProductStep> steps(long productId); }
