package com.laconic.hongta.lumi.serviceimpl;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.laconic.hongta.lumi.repository.LumiStore;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Duration;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.stereotype.Component;

@Component
public class LumiLine {

    private static final TypeReference<Map<String, Object>> MAP = new TypeReference<>() {
    };

    private final LumiStore store;
    private final ObjectMapper json;
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).build();

    public LumiLine(LumiStore store, ObjectMapper json) {
        this.store = store;
        this.json = json;
    }

    public Map<String, Object> setting(String key) {
        return store.setting(key).map(this::read).orElseGet(LinkedHashMap::new);
    }

    public void saveSetting(String key, Map<String, Object> body) {
        try {
            store.saveSetting(key, json.writeValueAsString(body));
        } catch (Exception exception) {
            throw new IllegalStateException("Could not save Lumi setting");
        }
    }

    public boolean signature(byte[] raw, String header, String secret) {
        if (secret == null || secret.isBlank() || header == null) {
            return false;
        }
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            byte[] expected = Base64.getEncoder().encodeToString(mac.doFinal(raw)).getBytes(StandardCharsets.UTF_8);
            byte[] given = header.getBytes(StandardCharsets.UTF_8);
            return expected.length == given.length && MessageDigest.isEqual(expected, given);
        } catch (Exception exception) {
            return false;
        }
    }

    public boolean reply(String replyToken, String text, String token) {
        if (replyToken == null || replyToken.isBlank() || token == null || token.isBlank()) {
            return false;
        }
        return post("https://api.line.me/v2/bot/message/reply", token, Map.of(
                "replyToken", replyToken,
                "messages", List.of(Map.of("type", "text", "text", clip(text, 4900)))));
    }

    public boolean push(String to, String text, String token) {
        if (to == null || to.isBlank() || token == null || token.isBlank()) {
            return false;
        }
        return post("https://api.line.me/v2/bot/message/push", token, Map.of(
                "to", to,
                "messages", List.of(Map.of("type", "text", "text", clip(text, 4900)))));
    }

    public String claude(String apiKey, String system, String user, int maxTokens) {
        if (apiKey == null || apiKey.isBlank()) {
            return "";
        }
        Map<String, Object> body = Map.of(
                "model", "claude-haiku-4-5-20251001",
                "max_tokens", maxTokens,
                "system", system,
                "messages", List.of(Map.of("role", "user", "content", user)));
        try {
            String payload = json.writeValueAsString(body);
            HttpRequest request = HttpRequest.newBuilder(URI.create("https://api.anthropic.com/v1/messages"))
                    .timeout(Duration.ofSeconds(25))
                    .header("content-type", "application/json")
                    .header("x-api-key", apiKey)
                    .header("anthropic-version", "2023-06-01")
                    .POST(HttpRequest.BodyPublishers.ofString(payload))
                    .build();
            HttpResponse<String> response = http.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() >= 300) {
                return "";
            }
            Map<String, Object> parsed = read(response.body());
            Object content = parsed.get("content");
            if (!(content instanceof List<?> blocks)) {
                return "";
            }
            StringBuilder text = new StringBuilder();
            for (Object block : blocks) {
                if (block instanceof Map<?, ?> map && map.get("text") != null) {
                    text.append(map.get("text"));
                }
            }
            return text.toString().trim();
        } catch (Exception exception) {
            return "";
        }
    }

    public Map<String, Object> read(String body) {
        if (body == null || body.isBlank()) {
            return new LinkedHashMap<>();
        }
        try {
            Map<String, Object> parsed = json.readValue(body, MAP);
            return parsed == null ? new LinkedHashMap<>() : new LinkedHashMap<>(parsed);
        } catch (Exception exception) {
            return new LinkedHashMap<>();
        }
    }

    public String write(Map<String, Object> body) {
        try {
            return json.writeValueAsString(body);
        } catch (Exception exception) {
            return "{}";
        }
    }

    private boolean post(String url, String token, Map<String, Object> body) {
        try {
            HttpRequest request = HttpRequest.newBuilder(URI.create(url))
                    .timeout(Duration.ofSeconds(15))
                    .header("content-type", "application/json")
                    .header("authorization", "Bearer " + token)
                    .POST(HttpRequest.BodyPublishers.ofString(json.writeValueAsString(body)))
                    .build();
            HttpResponse<String> response = http.send(request, HttpResponse.BodyHandlers.ofString());
            return response.statusCode() < 300;
        } catch (Exception exception) {
            return false;
        }
    }

    private static String clip(String text, int max) {
        String value = text == null ? "" : text;
        return value.length() <= max ? value : value.substring(0, max);
    }
}
