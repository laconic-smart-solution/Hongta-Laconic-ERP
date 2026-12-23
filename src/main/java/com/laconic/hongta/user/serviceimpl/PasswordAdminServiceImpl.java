package com.laconic.hongta.user.serviceimpl;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.laconic.hongta.auth.model.AppUser;
import com.laconic.hongta.auth.repository.AuthRepository;
import com.laconic.hongta.common.AccessGuard;
import com.laconic.hongta.common.BusinessException;
import com.laconic.hongta.common.ForbiddenException;
import com.laconic.hongta.store.model.StoredDoc;
import com.laconic.hongta.store.repository.StoreRepository;
import com.laconic.hongta.user.model.UserDraft;
import com.laconic.hongta.user.repository.UserRepository;
import com.laconic.hongta.user.service.PasswordAdminService;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class PasswordAdminServiceImpl implements PasswordAdminService {

    private static final TypeReference<Map<String, Object>> MAP = new TypeReference<>() {
    };
    private static final String DEFAULT_PASSWORD = "123456789";

    private final StoreRepository store;
    private final AuthRepository auth;
    private final UserRepository users;
    private final PasswordEncoder passwords;
    private final AccessGuard access;
    private final ObjectMapper json;
    private final List<String> superAdmins;

    public PasswordAdminServiceImpl(StoreRepository store, AuthRepository auth, UserRepository users,
                                    PasswordEncoder passwords, AccessGuard access, ObjectMapper json,
                                    @Value("${hongta.super-admins:thanapornxie@gmail.com}") List<String> superAdmins) {
        this.store = store;
        this.auth = auth;
        this.users = users;
        this.passwords = passwords;
        this.access = access;
        this.json = json;
        this.superAdmins = superAdmins;
    }

    @Override
    @Transactional
    public Map<String, Object> handle(String action, String uid) {
        String email = access.current().email() == null ? "" : access.current().email().toLowerCase(Locale.ROOT);
        boolean allowed = superAdmins.stream().anyMatch(item -> item != null && item.equalsIgnoreCase(email));
        if (!allowed) {
            throw new ForbiddenException("Only a permanent admin can reset passwords");
        }
        if ("seedAll".equals(action)) {
            return seedAll();
        }
        if ("resetOne".equals(action)) {
            if (uid == null || uid.isBlank()) {
                throw new BusinessException("uid is required");
            }
            resetOne(uid);
            return Map.of("ok", true, "uid", uid);
        }
        throw new BusinessException("Unknown action");
    }

    private Map<String, Object> seedAll() {
        int seeded = 0;
        int skipped = 0;
        List<String> failedEmails = new ArrayList<>();
        List<StoredDoc> docs = all("users");
        for (StoredDoc doc : docs) {
            Map<String, Object> body = read(doc);
            String mail = text(body, "email");
            if (mail.isBlank()) {
                skipped++;
                continue;
            }
            if (!text(body, "passwordChangedAt").isBlank()) {
                skipped++;
                continue;
            }
            try {
                ensurePassword(mail, body);
                body.put("mustChangePassword", true);
                body.put("passwordSeededAt", Instant.now().toString());
                write("users", doc.docKey(), body);
                seeded++;
            } catch (RuntimeException exception) {
                failedEmails.add(mail);
            }
        }
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("seeded", seeded);
        result.put("skipped", skipped);
        result.put("failed", failedEmails.size());
        result.put("failedEmails", failedEmails);
        result.put("total", docs.size());
        return result;
    }

    private void resetOne(String uid) {
        StoredDoc doc = store.find("users", uid).orElseThrow(() -> new BusinessException("User profile not found"));
        Map<String, Object> body = read(doc);
        String mail = text(body, "email");
        if (mail.isBlank()) {
            throw new BusinessException("User has no email");
        }
        ensurePassword(mail, body);
        body.put("mustChangePassword", true);
        body.put("passwordChangedAt", "");
        body.put("passwordSeededAt", Instant.now().toString());
        write("users", uid, body);
    }

    private void ensurePassword(String mail, Map<String, Object> body) {
        String hash = passwords.encode(DEFAULT_PASSWORD);
        AppUser existing = auth.findByEmail(mail).orElse(null);
        if (existing != null) {
            users.updatePassword(existing.userId(), hash);
            return;
        }
        String name = text(body, "nickname");
        if (name.isBlank()) {
            name = (text(body, "firstName") + " " + text(body, "lastName")).trim();
        }
        if (name.isBlank()) {
            name = mail;
        }
        String role = text(body, "role");
        if (role.isBlank()) {
            role = "member";
        }
        users.insert(new UserDraft(mail.toLowerCase(Locale.ROOT), hash, name, text(body, "department"), null,
                role, null, "Y", "N"));
    }

    private List<StoredDoc> all(String collection) {
        long total = store.count(collection);
        List<StoredDoc> docs = new ArrayList<>();
        for (int page = 1; (page - 1L) * 2000 < total || page == 1; page++) {
            List<StoredDoc> slice = store.list(collection, page, 2000);
            docs.addAll(slice);
            if (slice.size() < 2000) {
                break;
            }
        }
        return docs;
    }

    private Map<String, Object> read(StoredDoc doc) {
        if (doc.body() == null || doc.body().isBlank()) {
            return new LinkedHashMap<>();
        }
        try {
            Map<String, Object> parsed = json.readValue(doc.body(), MAP);
            return parsed == null ? new LinkedHashMap<>() : new LinkedHashMap<>(parsed);
        } catch (Exception exception) {
            return new LinkedHashMap<>();
        }
    }

    private void write(String collection, String id, Map<String, Object> body) {
        body.put("id", id);
        try {
            store.save(collection, id, json.writeValueAsString(body), access.current().email());
        } catch (Exception exception) {
            throw new BusinessException("Could not save user profile");
        }
    }

    private static String text(Map<String, Object> body, String key) {
        Object value = body.get(key);
        return value == null ? "" : String.valueOf(value).trim();
    }
}
