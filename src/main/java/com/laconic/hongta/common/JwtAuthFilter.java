package com.laconic.hongta.common;

import com.laconic.hongta.auth.model.AppUser;
import com.laconic.hongta.auth.repository.AuthRepository;
import io.jsonwebtoken.Claims;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.List;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;

public class JwtAuthFilter extends OncePerRequestFilter {

    private final JwtService jwtService;
    private final AuthRepository users;

    public JwtAuthFilter(JwtService jwtService, AuthRepository users) {
        this.jwtService = jwtService;
        this.users = users;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        String header = request.getHeader("Authorization");
        if (header != null && header.startsWith("Bearer ") && SecurityContextHolder.getContext().getAuthentication() == null) {
            try {
                Claims claims = jwtService.parse(header.substring(7));
                long userId = Long.parseLong(claims.getSubject());
                // Y=active, R=registered (needs profile), P=pending Jessie approval — all may call /me + /profile.
                users.findById(userId).filter(JwtAuthFilter::mayAuthenticate).ifPresent(this::authenticate);
            } catch (RuntimeException ignored) {
                SecurityContextHolder.clearContext();
            }
        }
        chain.doFilter(request, response);
    }

    private static boolean mayAuthenticate(AppUser user) {
        String flag = user.activeFlag() == null ? "" : user.activeFlag().trim().toUpperCase();
        return "Y".equals(flag) || "R".equals(flag) || "P".equals(flag);
    }

    private void authenticate(AppUser user) {
        HongtaPrincipal principal = new HongtaPrincipal(
                user.userId(), user.email(), user.displayName(), user.department(), user.extraDepts(),
                user.roleCode(), user.positionKey(), "Y".equalsIgnoreCase(user.paulFlag()),
                user.pages(), user.caps());
        String role = user.roleCode() == null ? "member" : user.roleCode();
        UsernamePasswordAuthenticationToken token = new UsernamePasswordAuthenticationToken(
                principal, null, List.of(new SimpleGrantedAuthority("ROLE_" + role.toUpperCase())));
        SecurityContextHolder.getContext().setAuthentication(token);
    }
}
