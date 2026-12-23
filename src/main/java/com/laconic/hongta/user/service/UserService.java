package com.laconic.hongta.user.service;

import com.laconic.hongta.auth.dto.response.MeResponse;
import com.laconic.hongta.common.PageResponse;
import com.laconic.hongta.user.dto.request.UserAccessRequest;
import com.laconic.hongta.user.dto.request.UserRequest;
import com.laconic.hongta.user.dto.response.UserCatalogResponse;

public interface UserService {

    UserCatalogResponse catalog();

    PageResponse<MeResponse> search(String query, int page, int size);

    MeResponse get(long userId);

    MeResponse create(UserRequest request);

    MeResponse update(long userId, UserRequest request);

    MeResponse replaceAccess(long userId, UserAccessRequest request);

    MeResponse applyPreset(long userId, String positionKey);

    /** Clears pending registration gate (ACTIVE_FLAG P/R → Y). */
    MeResponse approve(long userId);
}
