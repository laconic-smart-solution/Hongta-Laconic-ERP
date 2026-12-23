package com.laconic.hongta.installer.service;

import com.laconic.hongta.common.PageResponse;
import com.laconic.hongta.installer.dto.request.InstallerRequest;
import com.laconic.hongta.installer.dto.response.InstallerResponse;

public interface InstallerService {
    PageResponse<InstallerResponse> search(String query, int page, int size);
    InstallerResponse get(long id);
    InstallerResponse create(InstallerRequest request);
    InstallerResponse update(long id, InstallerRequest request);
}
