package com.laconic.hongta.user.web;

import com.laconic.hongta.auth.dto.response.MeResponse;
import com.laconic.hongta.common.ApiResponse;
import com.laconic.hongta.common.PageResponse;
import com.laconic.hongta.user.dto.request.PasswordAdminRequest;
import com.laconic.hongta.user.dto.request.UserAccessRequest;
import com.laconic.hongta.user.dto.request.UserRequest;
import com.laconic.hongta.user.dto.response.UserCatalogResponse;
import com.laconic.hongta.user.service.PasswordAdminService;
import com.laconic.hongta.user.service.UserService;
import java.util.Map;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/users")
public class UserController {

    private final UserService userService;
    private final PasswordAdminService passwordAdminService;

    public UserController(UserService userService, PasswordAdminService passwordAdminService) {
        this.userService = userService;
        this.passwordAdminService = passwordAdminService;
    }

    @GetMapping("/catalog")
    public ApiResponse<UserCatalogResponse> catalog() {
        return ApiResponse.ok(userService.catalog());
    }

    @GetMapping
    public ApiResponse<PageResponse<MeResponse>> list(
            @RequestParam(required = false) String q,
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "20") int size) {
        return ApiResponse.ok(userService.search(q, page, size));
    }

    @GetMapping("/{id}")
    public ApiResponse<MeResponse> get(@PathVariable long id) {
        return ApiResponse.ok(userService.get(id));
    }

    @PostMapping
    public ApiResponse<MeResponse> create(@Valid @RequestBody UserRequest request) {
        return ApiResponse.ok(userService.create(request));
    }

    @PutMapping("/{id}")
    public ApiResponse<MeResponse> update(@PathVariable long id, @Valid @RequestBody UserRequest request) {
        return ApiResponse.ok(userService.update(id, request));
    }

    @PutMapping("/{id}/access")
    public ApiResponse<MeResponse> access(@PathVariable long id, @Valid @RequestBody UserAccessRequest request) {
        return ApiResponse.ok(userService.replaceAccess(id, request));
    }

    @PostMapping("/password-admin")
    public ApiResponse<Map<String, Object>> passwordAdmin(@Valid @RequestBody PasswordAdminRequest request) {
        return ApiResponse.ok(passwordAdminService.handle(request.action(), request.uid()));
    }

    @PostMapping("/{id}/preset/{positionKey}")
    public ApiResponse<MeResponse> preset(@PathVariable long id, @PathVariable String positionKey) {
        return ApiResponse.ok(userService.applyPreset(id, positionKey));
    }

    @PostMapping("/{id}/approve")
    public ApiResponse<MeResponse> approve(@PathVariable long id) {
        return ApiResponse.ok(userService.approve(id));
    }
}
