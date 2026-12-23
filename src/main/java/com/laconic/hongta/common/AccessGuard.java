package com.laconic.hongta.common;

import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;

@Component
public class AccessGuard {

    public HongtaPrincipal current() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null || !(authentication.getPrincipal() instanceof HongtaPrincipal principal)) {
            throw new ForbiddenException("Login required");
        }
        return principal;
    }

    public void requireCap(String cap) {
        if (!current().hasCap(cap)) {
            throw new ForbiddenException("Missing capability " + cap);
        }
    }

    public void requirePage(String page) {
        if (!current().hasPage(page)) {
            throw new ForbiddenException("Missing page " + page);
        }
    }

    public void requireAnyCap(String... caps) {
        HongtaPrincipal user = current();
        for (String cap : caps) {
            if (user.hasCap(cap)) {
                return;
            }
        }
        throw new ForbiddenException("Missing capability");
    }

    public boolean canSeeAmount() {
        return current().hasCap("seeAmount");
    }
}
