package com.corporate.service;

import com.corporate.config.AppConstants;
import com.corporate.config.PasswordUtil;
import com.corporate.exception.ForbiddenException;
import com.corporate.exception.InvalidDomainDataException;
import com.corporate.exception.UnauthorizedException;
import com.corporate.model.Customer;
import com.corporate.model.Role;
import com.corporate.model.User;
import com.corporate.repository.UserRepository;
import com.corporate.service.PortalDtos.LoginRequest;
import com.corporate.service.PortalDtos.LoginResponse;
import com.corporate.service.PortalDtos.RegisterCustomerRequest;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpSession;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Arrays;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Demonstrates: Server-side token/session authentication, role enforcement, and polymorphic User handling. */
@Service
public class AuthService {

    private static final long SESSION_HOURS = 12L;

    private final UserRepository userRepository;
    private final Map<String, AuthenticatedUser> tokenStore = new ConcurrentHashMap<>();

    public AuthService(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    /** Demonstrates: Immutable authenticated user snapshot held in thread-safe session map. */
    public record AuthenticatedUser(
            String token,
            Long userId,
            String fullName,
            String email,
            Role role,
            String displayBadge,
            String accessSummary,
            String platformOrigin,
            Instant expiresAt
    ) {
        public boolean isExpired() {
            return Instant.now().isAfter(this.expiresAt);
        }
    }

    @Transactional(readOnly = true)
    public LoginResponse login(LoginRequest request, HttpServletRequest httpRequest) {
        User user = this.userRepository.findByEmailIgnoreCase(request.email().trim())
                .orElseThrow(() -> new UnauthorizedException("Invalid email or password."));

        if (!PasswordUtil.matches(request.password(), user.getPasswordHash())) {
            throw new UnauthorizedException("Invalid email or password.");
        }

        String token = UUID.randomUUID().toString();
        AuthenticatedUser sessionUser = new AuthenticatedUser(
                token,
                user.getId(),
                user.getFullName(),
                user.getEmail(),
                user.getRole(),
                user.getDisplayBadge(),
                user.getAccessSummary(),
                user.getPlatformOrigin(),
                Instant.now().plus(SESSION_HOURS, ChronoUnit.HOURS));

        this.tokenStore.put(token, sessionUser);

        if (httpRequest != null) {
            HttpSession session = httpRequest.getSession(true);
            session.setAttribute(AppConstants.SESSION_USER_ATTR, sessionUser);
        }

        return toLoginResponse(sessionUser);
    }

    @Transactional
    public LoginResponse registerCustomer(RegisterCustomerRequest request) {
        if (this.userRepository.findByEmailIgnoreCase(request.email().trim()).isPresent()) {
            throw new InvalidDomainDataException("An account with this email already exists.");
        }
        Customer customer = new Customer(
                request.fullName(),
                request.email(),
                PasswordUtil.hashPassword(request.password()),
                request.organizationName());
        Customer saved = this.userRepository.save(customer);
        return new LoginResponse(
                null,
                saved.getId(),
                saved.getFullName(),
                saved.getEmail(),
                saved.getRole(),
                saved.getDisplayBadge(),
                saved.getAccessSummary(),
                saved.getPlatformOrigin());
    }

    public void logout(HttpServletRequest request) {
        String token = extractToken(request);
        if (token != null) {
            this.tokenStore.remove(token);
        }
        if (request != null) {
            HttpSession session = request.getSession(false);
            if (session != null) {
                Object attr = session.getAttribute(AppConstants.SESSION_USER_ATTR);
                if (attr instanceof AuthenticatedUser authUser) {
                    this.tokenStore.remove(authUser.token());
                }
                session.invalidate();
            }
        }
    }

    public AuthenticatedUser resolveCurrentUser(HttpServletRequest request) {
        if (request == null) {
            return null;
        }
        String token = extractToken(request);
        if (token != null) {
            AuthenticatedUser found = this.tokenStore.get(token);
            if (found != null) {
                if (found.isExpired()) {
                    this.tokenStore.remove(token);
                    return null;
                }
                return found;
            }
        }
        HttpSession session = request.getSession(false);
        if (session != null) {
            Object attr = session.getAttribute(AppConstants.SESSION_USER_ATTR);
            if (attr instanceof AuthenticatedUser authUser && !authUser.isExpired()) {
                return authUser;
            }
        }
        return null;
    }

    public AuthenticatedUser requireAuthenticated(HttpServletRequest request) {
        AuthenticatedUser user = resolveCurrentUser(request);
        if (user == null) {
            throw new UnauthorizedException("Authentication required. Provide a valid Bearer token or session.");
        }
        return user;
    }

    public AuthenticatedUser requireAnyRole(HttpServletRequest request, Role... allowedRoles) {
        AuthenticatedUser user = requireAuthenticated(request);
        boolean permitted = Arrays.asList(allowedRoles).contains(user.role());
        if (!permitted) {
            throw new ForbiddenException(
                    "Role " + user.role() + " is not permitted to access this resource.");
        }
        return user;
    }

    public LoginResponse toLoginResponse(AuthenticatedUser user) {
        return new LoginResponse(
                user.token(),
                user.userId(),
                user.fullName(),
                user.email(),
                user.role(),
                user.displayBadge(),
                user.accessSummary(),
                user.platformOrigin());
    }

    private String extractToken(HttpServletRequest request) {
        String authHeader = request.getHeader("Authorization");
        if (authHeader != null && authHeader.startsWith(AppConstants.AUTH_HEADER_BEARER_PREFIX)) {
            String bearer = authHeader.substring(AppConstants.AUTH_HEADER_BEARER_PREFIX.length()).trim();
            if (!bearer.isEmpty()) {
                return bearer;
            }
        }
        String customHeader = request.getHeader(AppConstants.AUTH_HEADER_TOKEN);
        if (customHeader != null && !customHeader.isBlank()) {
            return customHeader.trim();
        }
        return null;
    }
}
