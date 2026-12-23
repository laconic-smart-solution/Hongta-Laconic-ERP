package com.laconic.hongta.dashboard;

import com.laconic.hongta.dashboard.engine.CardEngine;
import com.laconic.hongta.dashboard.model.DashboardData;
import com.laconic.hongta.dashboard.serviceimpl.DashboardDataLoader;
import java.util.concurrent.CompletableFuture;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;

/** Loads store collections and parses them into the JS engine before the first user hits /summary. */
@Component
public class DashboardWarmup implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(DashboardWarmup.class);

    private final DashboardDataLoader loader;
    private final CardEngine engine;

    public DashboardWarmup(DashboardDataLoader loader, CardEngine engine) {
        this.loader = loader;
        this.engine = engine;
    }

    @Override
    public void run(ApplicationArguments args) {
        long started = System.currentTimeMillis();
        try {
            DashboardData data = loader.reload();
            engine.warm(data);
            // Purchasing is the common first click; warm that on the startup thread.
            engine.run(summaryInput("purchasing"), data);
            log.info("Dashboard engine warmed in {} ms (projects json {} KB)",
                    System.currentTimeMillis() - started,
                    data.projectsJson().length() / 1024);
            // Heavier views warm in the background so startup stays short.
            CompletableFuture.runAsync(() -> {
                for (String dept : new String[] {"sales", "accounting", "production", ""}) {
                    try {
                        engine.run(summaryInput(dept), data);
                    } catch (Exception exception) {
                        log.warn("Background dashboard warm for viewDept={} failed: {}", dept, exception.toString());
                    }
                }
                log.info("Background dashboard warm finished");
            });
        } catch (Exception exception) {
            log.warn("Dashboard warmup failed; the first /summary call will be slower: {}", exception.toString());
        }
    }

    private static String summaryInput(String viewDept) {
        return "{\"currentUser\":{\"uid\":\"0\",\"email\":\"warmup@local\",\"name\":\"warmup\","
                + "\"profile\":{\"id\":\"0\",\"uid\":\"0\",\"email\":\"warmup@local\",\"role\":\"admin\","
                + "\"department\":\"\",\"displayName\":\"warmup\",\"name\":\"warmup\",\"paul\":true,"
                + "\"perms\":{\"pages\":{\"dashboard\":true},\"caps\":{}}}},"
                + "\"filters\":{\"year\":\"\",\"month\":\"\",\"owner\":\"\"},\"viewDept\":\"" + viewDept + "\","
                + "\"summaryOnly\":true,\"skipReconcile\":true}";
    }
}
