package com.laconic.hongta.integration.fileservice;

import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * External Laconic file service (same as the-pop / Mosonic). Bound from {@code hongta.file-service.*}.
 */
@ConfigurationProperties(prefix = "hongta.file-service")
public class FileServiceProperties {

    private String url = "";
    private String uploadPath = "/upload";
    private String filePath = "/file";
    private String appRoot = "hongta";
    private String environment = "";
    private Duration connectTimeout = Duration.ofSeconds(10);
    private Duration readTimeout = Duration.ofSeconds(120);

    public String getUrl() {
        return url;
    }

    public void setUrl(String url) {
        this.url = url;
    }

    public String getUploadPath() {
        return uploadPath;
    }

    public void setUploadPath(String uploadPath) {
        this.uploadPath = uploadPath;
    }

    public String getFilePath() {
        return filePath;
    }

    public void setFilePath(String filePath) {
        this.filePath = filePath;
    }

    public String getAppRoot() {
        return appRoot;
    }

    public void setAppRoot(String appRoot) {
        this.appRoot = appRoot;
    }

    public String getEnvironment() {
        return environment;
    }

    public void setEnvironment(String environment) {
        this.environment = environment;
    }

    public Duration getConnectTimeout() {
        return connectTimeout;
    }

    public void setConnectTimeout(Duration connectTimeout) {
        this.connectTimeout = connectTimeout;
    }

    public Duration getReadTimeout() {
        return readTimeout;
    }

    public void setReadTimeout(Duration readTimeout) {
        this.readTimeout = readTimeout;
    }

    public boolean isConfigured() {
        return url != null && !url.isBlank();
    }

    public String baseUrlNormalized() {
        if (url == null) {
            return "";
        }
        return url.trim().replaceAll("/+$", "");
    }

    /** testing / production / development add a folder segment; anything else is skipped. */
    public String resolvedEnvironment() {
        String raw = environment == null ? "" : environment.trim().toLowerCase();
        return "testing".equals(raw) || "production".equals(raw) || "development".equals(raw) ? raw : null;
    }
}
