package com.laconic.hongta.integration.fileservice;

import java.util.ArrayList;
import java.util.List;
import org.springframework.stereotype.Component;

@Component
public class FileStoragePathBuilder {

    private final FileServiceProperties properties;

    public FileStoragePathBuilder(FileServiceProperties properties) {
        this.properties = properties;
    }

    /**
     * Hongta layout: {@code hongta/<env>/<folder...>} e.g. {@code hongta/testing/signatures}.
     * (Unlike the-pop's {@code testing/the-pop/...} order.)
     */
    public String buildFolderPath(String... segments) {
        List<String> parts = new ArrayList<>();
        String root = clean(properties.getAppRoot());
        if (!root.isEmpty()) {
            parts.add(root);
        }
        String env = properties.resolvedEnvironment();
        if (env != null) {
            parts.add(env);
        }
        if (segments != null) {
            for (String segment : segments) {
                String cleaned = clean(segment);
                if (!cleaned.isEmpty()) {
                    parts.add(cleaned);
                }
            }
        }
        return String.join("/", parts);
    }

    private static String clean(String segment) {
        if (segment == null) {
            return "";
        }
        return segment.trim().replaceAll("^/+|/+$", "");
    }
}
