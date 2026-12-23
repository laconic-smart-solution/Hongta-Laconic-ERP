package com.laconic.hongta.dashboard.engine;

import com.laconic.hongta.dashboard.model.DashboardData;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.BlockingQueue;
import java.util.concurrent.TimeUnit;
import org.graalvm.polyglot.Context;
import org.graalvm.polyglot.Source;
import org.graalvm.polyglot.Value;
import org.springframework.beans.factory.DisposableBean;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;

/**
 * Runs the dashboard card rules inside the API, so the browser receives counts instead of every project.
 * Parsed project/customer arrays stay in each JS context and are rebuilt only when store data changes.
 */
@Component
public class CardEngine implements DisposableBean {

    private static final String SCRIPT = "dashboard/card-engine.js";

    private final ZoneId zone;
    private final int poolSize;
    private final BlockingQueue<Slot> pool;
    private String scriptCode;

    public CardEngine(
            @org.springframework.beans.factory.annotation.Value("${hongta.dashboard.time-zone:Asia/Bangkok}") String zone,
            @org.springframework.beans.factory.annotation.Value("${hongta.dashboard.engine-pool-size:2}") int poolSize) {
        this.zone = ZoneId.of(zone);
        this.poolSize = Math.max(1, poolSize);
        this.pool = new ArrayBlockingQueue<>(this.poolSize);
        for (int i = 0; i < this.poolSize; i++) {
            pool.add(new Slot());
        }
    }

    public ZoneId zone() {
        return zone;
    }

    public String run(String inputJson, DashboardData data) {
        Slot slot = take();
        try {
            return slot.run(inputJson, data);
        } finally {
            pool.offer(slot);
        }
    }

    /** Parse the collections into every pool slot so the first user request is already warm. */
    public void warm(DashboardData data) {
        List<Slot> held = new ArrayList<>(poolSize);
        try {
            for (int i = 0; i < poolSize; i++) {
                Slot slot = take();
                held.add(slot);
                slot.bind(data);
            }
        } finally {
            held.forEach(pool::offer);
        }
    }

    private Slot take() {
        try {
            Slot slot = pool.poll(60, TimeUnit.SECONDS);
            if (slot == null) {
                throw new IllegalStateException("Dashboard engine is busy");
            }
            return slot;
        } catch (InterruptedException exception) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException("Interrupted waiting for dashboard engine", exception);
        }
    }

    private String script() {
        if (scriptCode == null) {
            try {
                scriptCode = new ClassPathResource(SCRIPT).getContentAsString(StandardCharsets.UTF_8);
            } catch (IOException exception) {
                throw new IllegalStateException("Cannot read " + SCRIPT, exception);
            }
        }
        return scriptCode;
    }

    @Override
    public void destroy() {
        Slot slot;
        while ((slot = pool.poll()) != null) {
            slot.close();
        }
    }

    private final class Slot {
        private Context context;
        private Value function;
        private Value jsonParse;
        private String dataVersion = "";
        private Value projects;
        private Value customers;
        private Value groups;
        private Value users;
        private Value creditNoteWait;

        synchronized String run(String inputJson, DashboardData data) {
            bind(data);
            return function.execute(inputJson, projects, customers, groups, users, creditNoteWait).asString();
        }

        synchronized void bind(DashboardData data) {
            ensureContext();
            if (data.version().equals(dataVersion) && projects != null) {
                return;
            }
            projects = jsonParse.execute(data.projectsJson());
            customers = jsonParse.execute(data.customersJson());
            groups = jsonParse.execute(data.groupsJson());
            users = jsonParse.execute(data.usersJson());
            creditNoteWait = jsonParse.execute(data.creditNoteWaitJson());
            dataVersion = data.version();
        }

        private void ensureContext() {
            if (function != null) {
                return;
            }
            try {
                context = Context.newBuilder("js")
                        .option("engine.WarnInterpreterOnly", "false")
                        .timeZone(zone)
                        .build();
                context.eval(Source.newBuilder("js", script(), "card-engine.js").build());
            } catch (IOException exception) {
                throw new IllegalStateException("Cannot load dashboard card engine", exception);
            }
            function = context.getBindings("js").getMember("hongtaDashboard");
            jsonParse = context.getBindings("js").getMember("JSON").getMember("parse");
        }

        synchronized void close() {
            if (context != null) {
                context.close(true);
                context = null;
                function = null;
                jsonParse = null;
                projects = null;
                customers = null;
                groups = null;
                users = null;
                creditNoteWait = null;
                dataVersion = "";
            }
        }
    }
}
