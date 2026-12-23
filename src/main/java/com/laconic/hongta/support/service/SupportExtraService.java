package com.laconic.hongta.support.service;
import com.laconic.hongta.support.model.QrJob; import java.util.List;
public interface SupportExtraService { long addQr(Long projectId, String qrCode, String note); List<QrJob> qrJobs(); long addMobile(String device); }
