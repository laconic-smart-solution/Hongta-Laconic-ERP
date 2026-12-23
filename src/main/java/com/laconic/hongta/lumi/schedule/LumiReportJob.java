package com.laconic.hongta.lumi.schedule;

import com.laconic.hongta.lumi.serviceimpl.LumiReportService;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
public class LumiReportJob {

    private final LumiReportService reports;

    public LumiReportJob(LumiReportService reports) {
        this.reports = reports;
    }

    @Scheduled(fixedDelay = 900000, initialDelay = 120000)
    public void tick() {
        try {
            reports.maybe(false);
        } catch (RuntimeException exception) {
            // A missing setting or a quiet database must not stop the API.
        }
    }
}
