package com.laconic.hongta.integration.fileservice;

import com.laconic.hongta.common.BusinessException;
import com.laconic.hongta.common.NotFoundException;
import com.laconic.hongta.integration.fileservice.dto.FileDownloadResponse;
import com.laconic.hongta.integration.fileservice.dto.FileServiceApiEnvelope;
import com.laconic.hongta.integration.fileservice.dto.FileServiceUploadData;
import java.io.IOException;
import java.io.InputStream;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.util.StreamUtils;
import org.springframework.util.StringUtils;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;

@Component
public class FileServiceClient {

    private static final Logger log = LoggerFactory.getLogger(FileServiceClient.class);
    private static final int BODY_LOG_LIMIT = 500;

    private final FileServiceProperties properties;
    private final HttpClient httpClient;
    private final RestClient restClient;

    public FileServiceClient(FileServiceProperties properties) {
        this.properties = properties;
        this.httpClient = HttpClient.newBuilder()
                .connectTimeout(properties.getConnectTimeout())
                .followRedirects(HttpClient.Redirect.NORMAL)
                .build();
        JdkClientHttpRequestFactory requestFactory = new JdkClientHttpRequestFactory(httpClient);
        requestFactory.setReadTimeout(properties.getReadTimeout());
        this.restClient = RestClient.builder().requestFactory(requestFactory).build();
    }

    public boolean isConfigured() {
        return properties.isConfigured();
    }

    public FileServiceUploadData upload(byte[] bytes, String fileName, String mimeType, String folderPath) {
        String endpoint = requireBaseUrl() + normalizePath(properties.getUploadPath());
        String safeName = FileServiceMediaSupport.ensureFileNameHasExtension(fileName, mimeType);

        ByteArrayResource filePart = new ByteArrayResource(bytes) {
            @Override
            public String getFilename() {
                return safeName;
            }
        };
        HttpHeaders fileHeaders = new HttpHeaders();
        fileHeaders.setContentType(parseMediaType(mimeType));
        fileHeaders.setContentDispositionFormData("file", safeName);

        MultiValueMap<String, Object> parts = new LinkedMultiValueMap<>();
        parts.add("file", new HttpEntity<>(filePart, fileHeaders));
        if (StringUtils.hasText(folderPath)) {
            parts.add("folderPath", folderPath.trim());
        }

        FileServiceApiEnvelope<FileServiceUploadData> payload;
        try {
            payload = restClient.post()
                    .uri(endpoint)
                    .contentType(MediaType.MULTIPART_FORM_DATA)
                    .body(parts)
                    .exchange((request, response) -> {
                        int status = response.getStatusCode().value();
                        if (status != 200 && status != 201) {
                            String bodyText = readBody(response.getBody());
                            log.warn("File service upload failed: status={} endpoint={} file={} body={}",
                                    status, endpoint, safeName, truncate(bodyText));
                            throw new FileServiceException(
                                    "File service upload failed (" + status + "): "
                                            + (StringUtils.hasText(bodyText) ? truncate(bodyText) : response.getStatusText()),
                                    status);
                        }
                        return response.bodyTo(new ParameterizedTypeReference<FileServiceApiEnvelope<FileServiceUploadData>>() {
                        });
                    });
        } catch (FileServiceException ex) {
            throw ex;
        } catch (ResourceAccessException ex) {
            log.error("File service unreachable: endpoint={} file={} error={}", endpoint, safeName, ex.getMessage());
            throw new FileServiceException("File service is unreachable: " + ex.getMessage(), 0, ex);
        } catch (RuntimeException ex) {
            log.error("File service upload error: endpoint={} file={} error={}", endpoint, safeName, ex.getMessage());
            throw new FileServiceException("File service upload failed: " + ex.getMessage(), 0, ex);
        }

        FileServiceUploadData data = payload == null ? null : payload.getData();
        if (payload == null || !payload.isSuccess() || data == null) {
            log.warn("File service returned invalid envelope: endpoint={} file={}", endpoint, safeName);
            throw new FileServiceException("File service returned an invalid response", 201);
        }

        String fileUrl = trimToEmpty(data.getFileUrl());
        String relativePath = trimToEmpty(data.getRelativePath());
        String url = !fileUrl.isEmpty() ? fileUrl : relativePath;
        if (url.isEmpty()) {
            log.warn("File service response missing file URL: endpoint={} file={}", endpoint, safeName);
            throw new FileServiceException("File service did not return a file URL", 201);
        }
        data.setFileUrl(url);
        data.setRelativePath(!relativePath.isEmpty() ? relativePath : url);
        return data;
    }

    public FileDownloadResponse download(String relativePath) {
        if (!StringUtils.hasText(relativePath)) {
            throw new IllegalArgumentException("relativePath is required");
        }
        URI uri = URI.create(buildFileUrl(relativePath));
        HttpRequest request = HttpRequest.newBuilder(uri)
                .timeout(properties.getReadTimeout())
                .GET()
                .build();

        HttpResponse<InputStream> response;
        try {
            response = httpClient.send(request, HttpResponse.BodyHandlers.ofInputStream());
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            throw new FileServiceException("File service download interrupted", 0, ex);
        } catch (IOException ex) {
            log.error("File service unreachable on download: relativePath={} error={}", relativePath, ex.getMessage());
            throw new FileServiceException("File service is unreachable: " + ex.getMessage(), 0, ex);
        }

        int status = response.statusCode();
        if (status >= 200 && status < 300) {
            Long contentLength = response.headers().firstValueAsLong("content-length").isPresent()
                    ? response.headers().firstValueAsLong("content-length").getAsLong()
                    : null;
            return new FileDownloadResponse(
                    response.body(),
                    response.headers().firstValue("content-type").orElse(null),
                    contentLength,
                    response.headers().firstValue("content-disposition").orElse(null));
        }

        closeQuietly(response.body());
        if (status == 404) {
            throw new NotFoundException("File not found");
        }
        if (status == 400) {
            throw new IllegalArgumentException("Invalid relativePath");
        }
        if (status >= 500) {
            throw new FileServiceException("File service is unavailable", status);
        }
        throw new FileServiceException("File download failed with status " + status, status);
    }

    public String buildFileUrl(String relativePath) {
        return requireBaseUrl() + normalizePath(properties.getFilePath())
                + "?relativePath=" + URLEncoder.encode(relativePath.trim(), StandardCharsets.UTF_8).replace("+", "%20");
    }

    private String requireBaseUrl() {
        if (!properties.isConfigured()) {
            throw new BusinessException("File service is not configured (set FILE_SERVICE_URL).");
        }
        return properties.baseUrlNormalized();
    }

    private static String normalizePath(String path) {
        if (!StringUtils.hasText(path)) {
            return "";
        }
        String p = path.trim();
        return p.startsWith("/") ? p : "/" + p;
    }

    private static MediaType parseMediaType(String mimeType) {
        if (!StringUtils.hasText(mimeType)) {
            return MediaType.APPLICATION_OCTET_STREAM;
        }
        try {
            return MediaType.parseMediaType(mimeType.trim());
        } catch (RuntimeException ex) {
            return MediaType.APPLICATION_OCTET_STREAM;
        }
    }

    private static String readBody(InputStream body) {
        if (body == null) {
            return "";
        }
        try {
            return StreamUtils.copyToString(body, StandardCharsets.UTF_8);
        } catch (IOException ex) {
            return "";
        }
    }

    private static String truncate(String value) {
        if (value == null) {
            return "";
        }
        return value.length() > BODY_LOG_LIMIT ? value.substring(0, BODY_LOG_LIMIT) + "..." : value;
    }

    private static String trimToEmpty(String value) {
        return value == null ? "" : value.trim();
    }

    private static void closeQuietly(InputStream stream) {
        if (stream == null) {
            return;
        }
        try {
            stream.close();
        } catch (IOException ignored) {
            // nothing
        }
    }
}
