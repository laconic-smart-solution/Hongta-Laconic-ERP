package com.laconic.hongta.prodboard.service;
import com.laconic.hongta.prodboard.dto.request.ReleaseRequest; import com.laconic.hongta.prodboard.dto.request.ShotRequest; import com.laconic.hongta.prodboard.dto.response.ProdTaskResponse; import java.util.List;
public interface ProdBoardService { List<ProdTaskResponse> list(String status); void release(ReleaseRequest request); ProdTaskResponse start(long id); ProdTaskResponse finish(long id); long addShot(ShotRequest request); }
