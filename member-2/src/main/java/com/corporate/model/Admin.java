package com.corporate.model;

import jakarta.persistence.Column;
import jakarta.persistence.DiscriminatorValue;
import jakarta.persistence.Entity;

/** Demonstrates: Subclass inheritance, super() constructor chaining, and method overriding in Admin. */
@Entity
@DiscriminatorValue("ADMIN")
public class Admin extends User {

    @Column(length = 60)
    private String adminLevel;

    protected Admin() {
        // Required by JPA
    }

    public Admin(String fullName, String email, String passwordHash, String adminLevel) {
        // super() chaining to abstract User constructor
        super(fullName, email, passwordHash, Role.ADMIN);
        this.adminLevel = (adminLevel == null || adminLevel.isBlank()) ? "SYSTEM_ADMIN" : adminLevel.trim();
    }

    public String getAdminLevel() {
        return this.adminLevel;
    }

    public void setAdminLevel(String adminLevel) {
        this.adminLevel = adminLevel;
    }

    // @Override: provides Admin-specific access capability summary
    @Override
    public String getAccessSummary() {
        return "Full administrative control (divisions, brands, products, news, events, inquiries) ["
                + this.adminLevel + "]";
    }

    // @Override: extends base badge with Admin privilege tag via super
    @Override
    public String getDisplayBadge() {
        return super.getDisplayBadge() + " - " + this.adminLevel;
    }

    // @Override: readable representation for logs and OOP demo
    @Override
    public String toString() {
        return "Admin{" + getDisplayBadge() + ", email='" + getEmail() + "'}";
    }
}
