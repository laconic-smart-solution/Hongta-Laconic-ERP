package com.laconic.hongta.user.repository;

import com.laconic.hongta.auth.model.AppUser;
import com.laconic.hongta.common.PageResult;
import com.laconic.hongta.user.model.UserDraft;
import java.util.List;

public interface UserRepository {

    PageResult<AppUser> search(String query, int page, int size);

    long insert(UserDraft draft);

    void update(long userId, UserDraft draft);

    void updatePassword(long userId, String passwordHash);

    void replaceAccess(long userId, List<String> pages, List<String> caps);

    boolean emailTaken(String email, Long exceptUserId);
}
