package com.corporate.model;

import jakarta.persistence.Column;
import jakarta.persistence.DiscriminatorValue;
import jakarta.persistence.Entity;

/** Demonstrates: Subclass inheritance, super() constructor chaining, and method overriding in Customer. */
@Entity
@DiscriminatorValue("CUSTOMER")
public class Customer extends User {

    @Column(length = 120)
    private String organizationName;

    protected Customer() {
        // Required by JPA
    }

    public Customer(String fullName, String email, String passwordHash, String organizationName) {
        // super() chaining to abstract User constructor
        super(fullName, email, passwordHash, Role.CUSTOMER);
        this.organizationName = (organizationName == null || organizationName.isBlank())
                ? "Independent Partner"
                : organizationName.trim();
    }

    public String getOrganizationName() {
        return this.organizationName;
    }

    public void setOrganizationName(String organizationName) {
        this.organizationName = organizationName;
    }

    // @Override: provides Customer read-only/public inquiry scope
    @Override
    public String getAccessSummary() {
        return "Public catalog browsing and business inquiry submission for: " + this.organizationName;
    }

    // @Override: appends organization name to parent display badge
    @Override
    public String getDisplayBadge() {
        return super.getDisplayBadge() + " @ " + this.organizationName;
    }

    // @Override: readable representation for logs and OOP demo
    @Override
    public String toString() {
        return "Customer{" + getDisplayBadge() + ", email='" + getEmail() + "'}";
    }
}
