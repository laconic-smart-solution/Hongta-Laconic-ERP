package com.laconic.hongta.document.service;
import com.laconic.hongta.document.dto.request.DocumentLinkRequest;
import com.laconic.hongta.document.dto.response.DocumentLinkResponse;
public interface DocumentService { DocumentLinkResponse link(DocumentLinkRequest request); }
