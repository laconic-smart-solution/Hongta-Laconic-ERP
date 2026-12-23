package com.laconic.hongta.integration.fileservice;

/** Failure talking to the external file service (mapped to HTTP 502). */
public class FileServiceException extends RuntimeException {

    private final int upstreamStatus;

    public FileServiceException(String message, int upstreamStatus) {
        super(message);
        this.upstreamStatus = upstreamStatus;
    }

    public FileServiceException(String message, int upstreamStatus, Throwable cause) {
        super(message, cause);
        this.upstreamStatus = upstreamStatus;
    }

    public int getUpstreamStatus() {
        return upstreamStatus;
    }

    public boolean isUnsupportedType() {
        String msg = getMessage() == null ? "" : getMessage().toLowerCase();
        return upstreamStatus == 400 && msg.contains("unsupported");
    }
}
