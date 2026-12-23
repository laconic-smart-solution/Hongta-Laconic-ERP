package com.laconic.hongta.installer.repository;

import com.laconic.hongta.common.PageResult;
import com.laconic.hongta.installer.model.Installer;
import java.util.Optional;

public interface InstallerRepository {
    PageResult<Installer> search(String query, int page, int size);
    Optional<Installer> findById(long id);
    long insert(Installer row, String actor);
    void update(long id, Installer row);
}
