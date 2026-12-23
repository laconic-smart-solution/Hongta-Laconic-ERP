package com.laconic.hongta.migrate;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.laconic.hongta.auth.repository.AuthRepository;
import com.laconic.hongta.store.repository.StoreRepository;
import com.laconic.hongta.store.service.StoreService;
import com.laconic.hongta.user.model.UserDraft;
import com.laconic.hongta.user.repository.UserRepository;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.core.annotation.Order;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

@Component
@Order(0)
@ConditionalOnProperty("hongta.import-dir")
public class JsonStoreImport implements CommandLineRunner {

    private static final TypeReference<List<Map<String, Object>>> LIST = new TypeReference<>() {
    };
    private static final String DEFAULT_PASSWORD = "123456789";

    private final StoreService store;
    private final StoreRepository documents;
    private final AuthRepository auth;
    private final UserRepository users;
    private final PasswordEncoder passwords;
    private final ObjectMapper json;
    private final String importDir;

    public JsonStoreImport(StoreService store, StoreRepository documents, AuthRepository auth, UserRepository users,
                           PasswordEncoder passwords, ObjectMapper json,
                           @Value("${hongta.import-dir:}") String importDir) {
        this.store = store;
        this.documents = documents;
        this.auth = auth;
        this.users = users;
        this.passwords = passwords;
        this.json = json;
        this.importDir = importDir;
    }

    @Override
    public void run(String... args) throws Exception {
        Path root = Path.of(importDir == null ? "" : importDir);
        if (!Files.isDirectory(root)) {
            return;
        }
        try (var files = Files.list(root)) {
            for (Path file : files.filter(path -> path.getFileName().toString().endsWith(".json")).toList()) {
                String collection = file.getFileName().toString().replaceFirst("\\.json$", "");
                List<Map<String, Object>> docs = json.readValue(Files.readString(file), LIST);
                int saved = 0;
                for (Map<String, Object> doc : docs) {
                    Object id = doc.get("id");
                    Object data = doc.get("data") instanceof Map<?, ?> ? doc.get("data") : doc;
                    if (!(data instanceof Map<?, ?> raw) || id == null) {
                        continue;
                    }
                    @SuppressWarnings("unchecked")
                    Map<String, Object> body = dates((Map<String, Object>) raw);
                    if ("users".equals(collection)) {
                        seedLogin(body);
                    }
                    store.importDocument(collection, String.valueOf(id), body);
                    saved++;
                }
                System.out.println("Imported " + saved + " " + collection);
            }
        }
        System.out.println("JSON store rows now " + documents.count("projects"));
    }

    private void seedLogin(Map<String, Object> body) {
        Object email = body.get("email");
        if (email == null || String.valueOf(email).isBlank()) {
            return;
        }
        String mail = String.valueOf(email).trim().toLowerCase();
        if (auth.findByEmail(mail).isPresent()) {
            return;
        }
        String name = text(body, "nickname");
        if (name.isBlank()) {
            name = (text(body, "firstName") + " " + text(body, "lastName")).trim();
        }
        if (name.isBlank()) {
            name = mail;
        }
        users.insert(new UserDraft(mail, passwords.encode(DEFAULT_PASSWORD), name, text(body, "department"), null,
                text(body, "role").isBlank() ? "member" : text(body, "role"), null, "Y", "N"));
        body.put("mustChangePassword", true);
        body.put("passwordSeededAt", java.time.Instant.now().toString());
    }

    @SuppressWarnings("unchecked")
    private static Map<String, Object> dates(Map<String, Object> body) {
        Object walked = walk(body);
        return walked instanceof Map<?, ?> map ? (Map<String, Object>) map : body;
    }

    private static Object walk(Object value) {
        if (value instanceof Map<?, ?> map) {
            Object seconds = map.get("seconds");
            if (seconds == null) {
                seconds = map.get("_seconds");
            }
            if (seconds instanceof Number && (map.containsKey("nanoseconds") || map.containsKey("_nanoseconds")) && map.size() <= 2) {
                return java.time.Instant.ofEpochSecond(((Number) seconds).longValue()).toString();
            }
            Map<String, Object> out = new java.util.LinkedHashMap<>();
            for (Map.Entry<?, ?> entry : map.entrySet()) {
                out.put(String.valueOf(entry.getKey()), walk(entry.getValue()));
            }
            return out;
        }
        if (value instanceof List<?> list) {
            return list.stream().map(JsonStoreImport::walk).toList();
        }
        return value;
    }

    private static String text(Map<String, Object> body, String key) {
        Object value = body.get(key);
        return value == null ? "" : String.valueOf(value).trim();
    }
}
