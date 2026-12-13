package com.corporate.model;

import jakarta.persistence.Column;
import jakarta.persistence.DiscriminatorValue;
import jakarta.persistence.Entity;

/** Demonstrates: Subclass inheritance, super() constructor chaining, and method overriding in Editor. */
@Entity
@DiscriminatorValue("EDITOR")
public class Editor extends User {

    @Column(length = 100)
    private String assignedBeat;

    protected Editor() {
        // Required by JPA
    }

    public Editor(String fullName, String email, String passwordHash, String assignedBeat) {
        // super() chaining to abstract User constructor
        super(fullName, email, passwordHash, Role.EDITOR);
        this.assignedBeat = (assignedBeat == null || assignedBeat.isBlank())
                ? "Corporate News & Events"
                : assignedBeat.trim();
    }

    public String getAssignedBeat() {
        return this.assignedBeat;
    }

    public void setAssignedBeat(String assignedBeat) {
        this.assignedBeat = assignedBeat;
    }

    // @Override: provides Editor-specific access summary
    @Override
    public String getAccessSummary() {
        return "Editorial publishing and catalog management for beat: " + this.assignedBeat;
    }

    // @Override: appends editorial beat to parent display badge
    @Override
    public String getDisplayBadge() {
        return super.getDisplayBadge() + " (Beat: " + this.assignedBeat + ")";
    }

    // @Override: readable representation for logs and OOP demo
    @Override
    public String toString() {
        return "Editor{" + getDisplayBadge() + ", email='" + getEmail() + "'}";
    }
}
