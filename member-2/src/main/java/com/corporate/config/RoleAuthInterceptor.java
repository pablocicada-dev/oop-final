package com.corporate.config;

import com.corporate.service.AuthService;
import com.corporate.service.AuthService.AuthenticatedUser;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.stereotype.Component;
import org.springframework.web.method.HandlerMethod;
import org.springframework.web.servlet.HandlerInterceptor;

/** Demonstrates: Interface implementation (HandlerInterceptor) enforcing server-side @RequireRole security. */
@Component
public class RoleAuthInterceptor implements HandlerInterceptor {

    public static final String REQUEST_AUTH_ATTR = "CORPORATE_AUTHENTICATED_USER";

    private final AuthService authService;

    public RoleAuthInterceptor(AuthService authService) {
        this.authService = authService;
    }

    // @Override: HandlerInterceptor hook executed before controller method invocation
    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) {
        if (!(handler instanceof HandlerMethod handlerMethod)) {
            return true;
        }
        RequireRole requireRole = handlerMethod.getMethodAnnotation(RequireRole.class);
        if (requireRole == null) {
            requireRole = handlerMethod.getBeanType().getAnnotation(RequireRole.class);
        }
        if (requireRole == null) {
            return true;
        }
        AuthenticatedUser authenticated = this.authService.requireAnyRole(request, requireRole.value());
        request.setAttribute(REQUEST_AUTH_ATTR, authenticated);
        return true;
    }
}
