package com.corporate.model;

import com.corporate.exception.InvalidDomainDataException;
import jakarta.persistence.Column;
import jakarta.persistence.DiscriminatorColumn;
import jakarta.persistence.DiscriminatorType;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Inheritance;
import jakarta.persistence.InheritanceType;
import jakarta.persistence.Table;
import java.util.concurrent.atomic.AtomicInteger;

/** Demonstrates: Abstract base class, inheritance hierarchy, static counter, final method, and this keyword. */
@Entity
@Table(name = "users")
@Inheritance(strategy = InheritanceType.SINGLE_TABLE)
@DiscriminatorColumn(name = "user_type", discriminatorType = DiscriminatorType.STRING)
public abstract class User {

    public static final String PLATFORM_ORIGIN = "Aegis Consolidated Industries";
    private static final AtomicInteger CREATED_USER_COUNT = new AtomicInteger(0);

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 120)
    private String fullName;

    @Column(nullable = false, unique = true, length = 160)
    private String email;

    @Column(nullable = false, length = 255)
    private String passwordHash;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private Role role;

    protected User() {
        // Required by JPA
    }

    protected User(String fullName, String email, String passwordHash, Role role) {
        this.setFullName(fullName);
        this.setEmail(email);
        this.setPasswordHash(passwordHash);
        this.role = role;
        CREATED_USER_COUNT.incrementAndGet();
    }

    public static int getCreatedUserCount() {
        return CREATED_USER_COUNT.get();
    }

    public final String getPlatformOrigin() {
        return PLATFORM_ORIGIN;
    }

    public abstract String getAccessSummary();

    public String getDisplayBadge() {
        return this.fullName + " [" + this.role + "]";
    }

    public Long getId() {
        return this.id;
    }

    public String getFullName() {
        return this.fullName;
    }

    public void setFullName(String fullName) {
        if (fullName == null || fullName.trim().length() < 2) {
            throw new InvalidDomainDataException("User fullName must be at least 2 characters.");
        }
        this.fullName = fullName.trim();
    }

    public String getEmail() {
        return this.email;
    }

    public void setEmail(String email) {
        if (email == null || !email.contains("@") || email.trim().length() < 5) {
            throw new InvalidDomainDataException("User email must be valid.");
        }
        this.email = email.trim().toLowerCase();
    }

    public String getPasswordHash() {
        return this.passwordHash;
    }

    public void setPasswordHash(String passwordHash) {
        if (passwordHash == null || passwordHash.isBlank()) {
            throw new InvalidDomainDataException("Password hash must not be blank.");
        }
        this.passwordHash = passwordHash;
    }

    public Role getRole() {
        return this.role;
    }
}
