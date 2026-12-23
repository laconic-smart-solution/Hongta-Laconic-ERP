package com.laconic.hongta.auth.repository;

import com.laconic.hongta.auth.model.AppUser;
import java.util.Optional;

public interface AuthRepository {

    Optional<AppUser> findByEmail(String email);

    Optional<AppUser> findById(long userId);
}
