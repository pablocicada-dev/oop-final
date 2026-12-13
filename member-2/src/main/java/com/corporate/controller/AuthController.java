package com.corporate.controller;

import com.corporate.service.AuthService;
import com.corporate.service.AuthService.AuthenticatedUser;
import com.corporate.service.PortalDtos.LoginRequest;
import com.corporate.service.PortalDtos.LoginResponse;
import com.corporate.service.PortalDtos.RegisterCustomerRequest;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Demonstrates: Authentication REST controller delegating token/session logic to AuthService. */
@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @PostMapping("/login")
    public LoginResponse login(@Valid @RequestBody LoginRequest request, HttpServletRequest httpRequest) {
        return this.authService.login(request, httpRequest);
    }

    @PostMapping("/register")
    public ResponseEntity<LoginResponse> register(@Valid @RequestBody RegisterCustomerRequest request) {
        LoginResponse created = this.authService.registerCustomer(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @PostMapping("/logout")
    public ResponseEntity<Void> logout(HttpServletRequest request) {
        this.authService.logout(request);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/me")
    public LoginResponse currentUser(HttpServletRequest request) {
        AuthenticatedUser user = this.authService.requireAuthenticated(request);
        return this.authService.toLoginResponse(user);
    }
}
