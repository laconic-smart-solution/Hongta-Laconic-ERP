package com.laconic.hongta.user.serviceimpl;

import com.laconic.hongta.auth.dto.response.MeResponse;
import com.laconic.hongta.auth.model.AppUser;
import com.laconic.hongta.auth.repository.AuthRepository;
import com.laconic.hongta.auth.serviceimpl.AuthServiceImpl;
import com.laconic.hongta.common.AccessGuard;
import com.laconic.hongta.common.ForbiddenException;
import com.laconic.hongta.common.HongtaCatalog;
import com.laconic.hongta.common.HongtaPrincipal;
import com.laconic.hongta.common.NotFoundException;
import com.laconic.hongta.common.PageResponse;
import com.laconic.hongta.user.dto.request.UserAccessRequest;
import com.laconic.hongta.user.dto.request.UserRequest;
import com.laconic.hongta.user.dto.response.UserCatalogResponse;
import com.laconic.hongta.user.model.UserDraft;
import com.laconic.hongta.user.repository.UserRepository;
import com.laconic.hongta.user.service.UserService;
import com.laconic.hongta.user.validation.UserValidator;
import com.laconic.hongta.common.BusinessException;
import com.laconic.hongta.common.Db;
import java.util.List;
import java.util.Locale;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class UserServiceImpl implements UserService {

    private final UserRepository users;
    private final AuthRepository authRepository;
    private final UserValidator validator;
    private final AccessGuard access;
    private final PasswordEncoder passwordEncoder;
    private final List<String> superAdmins;

    public UserServiceImpl(UserRepository users, AuthRepository authRepository, UserValidator validator,
                            AccessGuard access, PasswordEncoder passwordEncoder,
                            @Value("${hongta.super-admins:thanapornxie@gmail.com}") List<String> superAdmins) {
        this.users = users;
        this.authRepository = authRepository;
        this.validator = validator;
        this.access = access;
        this.passwordEncoder = passwordEncoder;
        this.superAdmins = superAdmins;
    }

    @Override
    public UserCatalogResponse catalog() {
        access.requireCap("managePerms");
        return new UserCatalogResponse(HongtaCatalog.PAGES, HongtaCatalog.CAPS, HongtaCatalog.PRESETS);
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<MeResponse> search(String query, int page, int size) {
        access.current();
        var result = users.search(Db.blankToNull(query), page, size);
        return new PageResponse<>(result.items().stream().map(AuthServiceImpl::toMe).toList(),
                result.total(), result.page(), result.size());
    }

    @Override
    @Transactional(readOnly = true)
    public MeResponse get(long userId) {
        access.current();
        return AuthServiceImpl.toMe(require(userId));
    }

    @Override
    @Transactional
    public MeResponse create(UserRequest request) {
        access.requireCap("managePerms");
        validator.validateCreate(request);
        if (users.emailTaken(request.email(), null)) {
            throw new BusinessException("Email already exists");
        }
        long id = users.insert(draft(request, passwordEncoder.encode(request.password())));
        if (request.positionKey() != null && !request.positionKey().isBlank()) {
            applyPreset(id, request.positionKey());
        }
        return AuthServiceImpl.toMe(require(id));
    }

    @Override
    @Transactional
    public MeResponse update(long userId, UserRequest request) {
        access.requireCap("managePerms");
        validator.validate(request);
        AppUser existing = require(userId);
        if (users.emailTaken(request.email(), userId)) {
            throw new BusinessException("Email already exists");
        }
        users.update(userId, draft(request, existing.passwordHash()));
        if (request.password() != null && !request.password().isBlank()) {
            if (request.password().length() < 8) {
                throw new BusinessException("Password must be at least 8 characters");
            }
            users.updatePassword(userId, passwordEncoder.encode(request.password()));
        }
        return AuthServiceImpl.toMe(require(userId));
    }

    @Override
    @Transactional
    public MeResponse replaceAccess(long userId, UserAccessRequest request) {
        access.requireCap("managePerms");
        validator.validateAccess(request);
        AppUser existing = require(userId);
        users.replaceAccess(userId, request.pages().stream().distinct().toList(), request.caps().stream().distinct().toList());
        // Setting permissions = approve pending registration (same as old Firebase).
        approveIfPending(existing);
        return AuthServiceImpl.toMe(require(userId));
    }

    @Override
    @Transactional
    public MeResponse applyPreset(long userId, String positionKey) {
        access.requireCap("managePerms");
        HongtaCatalog.Preset preset = HongtaCatalog.requirePreset(positionKey);
        AppUser existing = require(userId);
        users.update(userId, new UserDraft(existing.email(), existing.passwordHash(), existing.displayName(),
                preset.department(), existing.extraDepts(), preset.role(), positionKey,
                "Y", existing.paulFlag()));
        users.replaceAccess(userId, preset.pages(), preset.caps());
        return AuthServiceImpl.toMe(require(userId));
    }

    @Override
    @Transactional
    public MeResponse approve(long userId) {
        requireAdminApprover();
        AppUser existing = require(userId);
        users.update(existing.userId(), new UserDraft(existing.email(), existing.passwordHash(), existing.displayName(),
                existing.department(), existing.extraDepts(), existing.roleCode(), existing.positionKey(),
                "Y", existing.paulFlag()));
        return AuthServiceImpl.toMe(require(userId));
    }

    private void requireAdminApprover() {
        HongtaPrincipal principal = access.current();
        String email = principal.email() == null ? "" : principal.email().trim().toLowerCase(Locale.ROOT);
        boolean superAdmin = superAdmins.stream()
                .anyMatch(item -> item != null && item.equalsIgnoreCase(email));
        boolean adminRole = principal.roleCode() != null && "admin".equalsIgnoreCase(principal.roleCode().trim());
        if (!superAdmin && !adminRole && !principal.hasCap("managePerms")) {
            throw new ForbiddenException("Missing capability managePerms");
        }
    }

    private void approveIfPending(AppUser existing) {
        String flag = existing.activeFlag() == null ? "" : existing.activeFlag().trim().toUpperCase();
        if ("P".equals(flag) || "R".equals(flag)) {
            users.update(existing.userId(), new UserDraft(existing.email(), existing.passwordHash(), existing.displayName(),
                    existing.department(), existing.extraDepts(), existing.roleCode(), existing.positionKey(),
                    "Y", existing.paulFlag()));
        }
    }

    private AppUser require(long userId) {
        return authRepository.findById(userId).orElseThrow(() -> new NotFoundException("User not found"));
    }

    private UserDraft draft(UserRequest request, String passwordHash) {
        String role = request.roleCode() == null || request.roleCode().isBlank() ? "member" : request.roleCode();
        return new UserDraft(request.email().trim().toLowerCase(), passwordHash, request.displayName().trim(),
                Db.blankToNull(request.department()), Db.blankToNull(request.extraDepts()), role,
                Db.blankToNull(request.positionKey()), Db.activeFlag(request.activeFlag()),
                Db.yn(request.paulFlag()));
    }
}
