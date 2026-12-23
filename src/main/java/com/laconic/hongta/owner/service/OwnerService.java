package com.laconic.hongta.owner.service;
import com.laconic.hongta.owner.dto.request.OwnerRequest; import com.laconic.hongta.owner.dto.response.OwnerResponse; import java.util.List;
public interface OwnerService { List<OwnerResponse> list(long orderId); List<OwnerResponse> save(OwnerRequest request); }
