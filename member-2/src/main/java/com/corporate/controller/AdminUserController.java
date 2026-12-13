package com.corporate.controller;

import com.corporate.config.PasswordUtil;
import com.corporate.config.RequireRole;
import com.corporate.exception.InvalidDomainDataException;
import com.corporate.exception.ResourceNotFoundException;
import com.corporate.model.Admin;
import com.corporate.model.Customer;
import com.corporate.model.Editor;
import com.corporate.model.Role;
import com.corporate.model.User;
import com.corporate.repository.UserRepository;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Demonstrates: ADMIN-only user management over polymorphic User hierarchy (Editor gets 403). */
@RestController
@RequestMapping("/api/admin/users")
@RequireRole(Role.ADMIN)
public class AdminUserController {

    private final UserRepository userRepository;

    public AdminUserController(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    /** Demonstrates: Request payload for creating an Admin, Editor, or Customer account. */
    public record CreateUserRequest(
            @NotBlank @Size(min = 2, max = 120) String fullName,
            @NotBlank @Email String email,
            @NotBlank @Size(min = 6, max = 80) String password,
            @NotNull Role role,
            String detail
    ) {}

    /** Demonstrates: Safe user summary DTO excluding password hashes. */
    public record UserSummaryDto(
            Long id,
            String fullName,
            String email,
            Role role,
            String displayBadge,
            String accessSummary
    ) {}

    @GetMapping
    public List<UserSummaryDto> listUsers() {
        return this.userRepository.findAll().stream()
                .map(this::toSummary)
                .toList();
    }

    @PostMapping
    public ResponseEntity<UserSummaryDto> createUser(@Valid @RequestBody CreateUserRequest request) {
        if (this.userRepository.findByEmailIgnoreCase(request.email().trim()).isPresent()) {
            throw new InvalidDomainDataException("An account with this email already exists.");
        }
        String hash = PasswordUtil.hashPassword(request.password());
        User user = switch (request.role()) {
            case ADMIN -> new Admin(request.fullName(), request.email(), hash, request.detail());
            case EDITOR -> new Editor(request.fullName(), request.email(), hash, request.detail());
            case CUSTOMER -> new Customer(request.fullName(), request.email(), hash, request.detail());
        };
        User saved = this.userRepository.save(user);
        return ResponseEntity.status(HttpStatus.CREATED).body(toSummary(saved));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteUser(@PathVariable Long id) {
        User user = this.userRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with id: " + id));
        this.userRepository.delete(user);
        return ResponseEntity.noContent().build();
    }

    private UserSummaryDto toSummary(User user) {
        return new UserSummaryDto(
                user.getId(),
                user.getFullName(),
                user.getEmail(),
                user.getRole(),
                user.getDisplayBadge(),
                user.getAccessSummary());
    }
}
