package com.laconic.hongta.support.repository;
import com.laconic.hongta.support.model.QrJob; import java.util.List;
public interface SupportExtraRepository { long addQr(Long projectId, String qrCode, String note); List<QrJob> qrJobs(); long addMobile(String email, String device); }
