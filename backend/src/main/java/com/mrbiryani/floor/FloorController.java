package com.mrbiryani.floor;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.mrbiryani.authorization.BranchAccess;
import com.mrbiryani.authorization.BranchLookup;
import com.mrbiryani.common.ApiException;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/** Dining tables, their status, and the waiter responsible for each table. Provisional until the ER review. */
@RestController
@RequestMapping("/api/v1/branches/{branchId}/tables")
public class FloorController {

    public record TableRequest(@NotBlank @Size(max = 20) String label, @NotNull @Min(1) @Max(30) Integer capacity) {}

    public record StatusRequest(@NotBlank String status) {}

    public record AssignRequest(@NotNull UUID waiterUserId) {}

    private static final List<String> STATUSES = List.of("AVAILABLE", "OCCUPIED", "RESERVED", "CLEANING");

    private final JdbcClient jdbc;
    private final BranchAccess branchAccess;

    private final BranchLookup branches;

    public FloorController(JdbcClient jdbc, BranchAccess branchAccess, BranchLookup branches) {
        this.jdbc = jdbc;
        this.branchAccess = branchAccess;
        this.branches = branches;
    }

    @GetMapping
    @PreAuthorize("hasAuthority('PERM_tables.read') or hasAuthority('PERM_reservations.manage_own') or hasAuthority('PERM_reservations.create')")
    Map<String, Object> tables(
            @PathVariable UUID branchId,
            @RequestParam(required = false) Instant at
    ) {
        Instant target = at == null ? Instant.now() : at;
        boolean staff = branchAccess.hasBranchPermission(branchId, "tables.read")
                || branchAccess.hasBranchPermission(branchId, "reservations.create");
        if (!staff) {
            if (!branchAccess.hasPermission("reservations.manage_own")) throw ApiException.notFound("Branch not found");
            return availableTables(branches.requireActive(branchId), target);
        }

        // Imminent reservation check: transition AVAILABLE table to RESERVED only when within 45 mins of reservation time
        jdbc.sql("UPDATE dining_tables SET status = 'RESERVED', version = version + 1 "
                + "WHERE id IN ("
                + "    SELECT table_id FROM reservations "
                + "    WHERE status = 'CONFIRMED' "
                + "      AND branch_id = :b "
                + "      AND table_id IS NOT NULL "
                + "      AND starts_at >= now() - interval '15 minutes' "
                + "      AND starts_at <= now() + interval '45 minutes' "
                + ") AND status = 'AVAILABLE'")
                .param("b", branchId).update();

        java.sql.Timestamp targetTs = java.sql.Timestamp.from(target);

        return Map.of("data", jdbc.sql("SELECT t.id, t.label, t.capacity, t.status, u.full_name AS waiter, "
                + "u.id AS waiter_user_id, "
                + "r.guest_name AS reservation_guest, r.starts_at AS reservation_time, "
                + "r.party_size AS reservation_party_size, r.status AS reservation_status, "
                + "CASE WHEN slot_res.id IS NOT NULL THEN true ELSE false END AS is_slot_reserved, "
                + "slot_res.guest_name AS slot_guest, slot_res.starts_at AS slot_starts_at "
                + "FROM dining_tables t LEFT JOIN table_assignments a ON a.table_id = t.id AND a.active "
                + "LEFT JOIN users u ON u.id = a.waiter_user_id "
                + "LEFT JOIN LATERAL ("
                + "    SELECT guest_name, starts_at, party_size, status FROM reservations "
                + "    WHERE table_id = t.id AND status IN ('CONFIRMED', 'REQUESTED') "
                + "      AND starts_at >= (now() - interval '30 minutes') "
                + "      AND starts_at < (now() + interval '24 hours') "
                + "    ORDER BY starts_at ASC LIMIT 1"
                + ") r ON true "
                + "LEFT JOIN LATERAL ("
                + "    SELECT id, guest_name, starts_at FROM reservations "
                + "    WHERE table_id = t.id AND status IN ('CONFIRMED', 'REQUESTED', 'CHECKED_IN') "
                + "      AND starts_at >= (:targetTs::timestamp with time zone - interval '45 minutes') "
                + "      AND starts_at <= (:targetTs::timestamp with time zone + interval '45 minutes') "
                + "    ORDER BY starts_at ASC LIMIT 1"
                + ") slot_res ON true "
                + "WHERE t.branch_id = :b ORDER BY t.label")
                .param("b", branchId)
                .param("targetTs", targetTs)
                .query().listOfRows());
    }

    private Map<String, Object> availableTables(UUID branchId, Instant at) {
        return Map.of("data", jdbc.sql("""
                SELECT t.id, t.label, t.capacity, t.status, EXISTS (
                    SELECT 1 FROM reservations r
                    WHERE r.table_id = t.id AND r.status IN ('CONFIRMED', 'REQUESTED', 'CHECKED_IN')
                    AND r.starts_at BETWEEN :at - interval '45 minutes' AND :at + interval '45 minutes'
                ) AS is_slot_reserved
                FROM dining_tables t WHERE t.branch_id = :branch ORDER BY t.label
                """).param("at", java.time.OffsetDateTime.ofInstant(at, java.time.ZoneOffset.UTC))
                .param("branch", branchId).query().listOfRows());
    }

    /** Active waiters in this branch, for assigning tables. Needs only the floor-assignment permission, not staff access. */
    @GetMapping("/waiters")
    @PreAuthorize("hasAnyAuthority('PERM_tables.assign', 'PERM_floor.assign_waiter')")
    Map<String, Object> waiters(@PathVariable UUID branchId) {
        branchAccess.require(branchId, "tables.assign", "floor.assign_waiter");
        return Map.of("data", jdbc.sql("SELECT u.id AS user_id, u.full_name FROM user_roles ur "
                + "JOIN roles r ON r.id = ur.role_id JOIN users u ON u.id = ur.user_id "
                + "WHERE ur.branch_id = :b AND ur.is_active AND r.code = 'WAITER' ORDER BY u.full_name")
                .param("b", branchId).query().listOfRows());
    }

    @PostMapping
    @PreAuthorize("hasAuthority('PERM_tables.allocate')")
    ResponseEntity<Map<String, Object>> create(@PathVariable UUID branchId, @Valid @RequestBody TableRequest body) {
        branchAccess.require(branchId, "tables.allocate");
        UUID id = UUID.randomUUID();
        try {
            jdbc.sql("INSERT INTO dining_tables (id, branch_id, label, capacity) VALUES (:id, :b, :l, :c)")
                    .param("id", id).param("b", branchId).param("l", body.label().trim()).param("c", body.capacity()).update();
        } catch (org.springframework.dao.DuplicateKeyException e) {
            throw ApiException.conflict("A table with this label already exists");
        }
        return ResponseEntity.status(HttpStatus.CREATED).body(Map.of("data", Map.of("id", id)));
    }

    @PatchMapping("/{tableId}/status")
    @PreAuthorize("hasAnyAuthority('PERM_tables.allocate', 'PERM_tables.release')")
    @Transactional
    Map<String, Object> setStatus(@PathVariable UUID branchId, @PathVariable UUID tableId, @Valid @RequestBody StatusRequest body) {
        branchAccess.require(branchId, "tables.allocate", "tables.release");
        String status = body.status().trim().toUpperCase();
        if (!STATUSES.contains(status)) throw ApiException.badRequest("Status must be one of " + STATUSES);
        int rows = jdbc.sql("UPDATE dining_tables SET status = :s, version = version + 1 WHERE id = :id AND branch_id = :b")
                .param("s", status).param("id", tableId).param("b", branchId).update();
        if (rows == 0) throw ApiException.notFound("Table not found");
        return Map.of("data", Map.of("id", tableId, "status", status));
    }

    /** Changes a table's label or seat count. */
    @PatchMapping("/{tableId}")
    @PreAuthorize("hasAuthority('PERM_tables.allocate')")
    Map<String, Object> updateTable(@PathVariable UUID branchId, @PathVariable UUID tableId, @Valid @RequestBody TableRequest body) {
        branchAccess.require(branchId, "tables.allocate");
        try {
            int rows = jdbc.sql("UPDATE dining_tables SET label = :l, capacity = :c, version = version + 1 "
                    + "WHERE id = :id AND branch_id = :b")
                    .param("l", body.label().trim()).param("c", body.capacity()).param("id", tableId).param("b", branchId).update();
            if (rows == 0) throw ApiException.notFound("Table not found");
        } catch (org.springframework.dao.DuplicateKeyException e) {
            throw ApiException.conflict("A table with this label already exists");
        }
        return Map.of("data", Map.of("id", tableId));
    }

    /** Removes a table. Only an available table can be removed, so no guest is seated at it. */
    @DeleteMapping("/{tableId}")
    @PreAuthorize("hasAuthority('PERM_tables.allocate')")
    ResponseEntity<Void> deleteTable(@PathVariable UUID branchId, @PathVariable UUID tableId) {
        branchAccess.require(branchId, "tables.allocate");
        String status = jdbc.sql("SELECT status FROM dining_tables WHERE id = :id AND branch_id = :b")
                .param("id", tableId).param("b", branchId).query(String.class).optional()
                .orElseThrow(() -> ApiException.notFound("Table not found"));
        if (!"AVAILABLE".equals(status)) throw ApiException.conflict("Only an available table can be removed");
        jdbc.sql("DELETE FROM dining_tables WHERE id = :id").param("id", tableId).update();
        return ResponseEntity.noContent().build();
    }

    /** Makes a waiter responsible for a table. The waiter must hold WAITER in this branch. */
    @PostMapping("/{tableId}/assignment")
    @PreAuthorize("hasAuthority('PERM_tables.assign')")
    @Transactional
    Map<String, Object> assign(@PathVariable UUID branchId, @PathVariable UUID tableId, @Valid @RequestBody AssignRequest body) {
        branchAccess.require(branchId, "tables.assign");
        boolean tableHere = jdbc.sql("SELECT EXISTS (SELECT 1 FROM dining_tables WHERE id = :id AND branch_id = :b)")
                .param("id", tableId).param("b", branchId).query(Boolean.class).single();
        if (!tableHere) throw ApiException.notFound("Table not found");
        boolean isWaiter = jdbc.sql("SELECT EXISTS (SELECT 1 FROM user_roles ur JOIN roles r ON r.id = ur.role_id "
                + "WHERE ur.user_id = :u AND ur.branch_id = :b AND ur.is_active AND r.code = 'WAITER')")
                .param("u", body.waiterUserId()).param("b", branchId).query(Boolean.class).single();
        if (!isWaiter) throw ApiException.badRequest("The selected user is not an active waiter in this branch");

        jdbc.sql("UPDATE table_assignments SET active = FALSE WHERE table_id = :t AND active").param("t", tableId).update();
        jdbc.sql("INSERT INTO table_assignments (id, table_id, waiter_user_id, assigned_by) VALUES (:id, :t, :w, :by)")
                .param("id", UUID.randomUUID()).param("t", tableId).param("w", body.waiterUserId())
                .param("by", branchAccess.currentUserId()).update();
        return Map.of("data", Map.of("tableId", tableId, "waiterUserId", body.waiterUserId()));
    }
}
