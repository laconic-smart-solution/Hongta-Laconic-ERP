package com.laconic.hongta.integration.fileservice.dto;

public record NormalizedMediaUpload(String fileName, String mimeType, String mediaKind, String folderPath) {

    public boolean isVideo() {
        return "video".equals(mediaKind);
    }
}
