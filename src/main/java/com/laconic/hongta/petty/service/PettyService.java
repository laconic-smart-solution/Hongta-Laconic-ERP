package com.laconic.hongta.petty.service;
import com.laconic.hongta.common.PageResponse; import com.laconic.hongta.petty.dto.request.PettyNoteRequest; import com.laconic.hongta.petty.dto.request.PettyPayRequest; import com.laconic.hongta.petty.dto.request.PettyRequest; import com.laconic.hongta.petty.dto.response.PettyResponse;
public interface PettyService {
    PageResponse<PettyResponse> search(String query, int page, int size);
    PettyResponse create(PettyRequest request);
    PettyResponse approve(long id);
    PettyResponse pay(long id, PettyPayRequest request);
    PettyResponse express(long id, PettyNoteRequest request);
    PettyResponse clear(long id, PettyNoteRequest request);
    PettyResponse reject(long id);
}
