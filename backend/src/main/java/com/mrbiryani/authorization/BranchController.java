package com.mrbiryani.authorization;

import java.util.List;
import java.util.UUID;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Public, read-only list of branches that accept business. Used by the website to choose where to order. */
@RestController
@RequestMapping("/api/v1/branches")
public class BranchController {

    public record BranchView(UUID id, String code, String name) {}

    public record AccessibleBranch(UUID id, String code, String name, List<String> permissions) {}

    private final JdbcClient jdbc;
    private final RestaurantContext restaurant;
    private final BranchAccess branchAccess;
    private final AuthorizationRepository authorization;

    public BranchController(JdbcClient jdbc, RestaurantContext restaurant, BranchAccess branchAccess, AuthorizationRepository authorization) {
        this.jdbc = jdbc;
        this.restaurant = restaurant;
        this.branchAccess = branchAccess;
        this.authorization = authorization;
    }

    @GetMapping("/accessible")
    @PreAuthorize("isAuthenticated()")
    List<AccessibleBranch> accessibleBranches() {
        UUID userId = branchAccess.currentUserId();
        return activeBranches().stream().filter(branch -> authorization.hasBranchAccess(userId, branch.id()))
                .map(branch -> new AccessibleBranch(branch.id(), branch.code(), branch.name(),
                        authorization.branchPermissions(userId, branch.id())))
                .toList();
    }

    @GetMapping
    List<BranchView> activeBranches() {
        return jdbc.sql("SELECT id, code, name FROM branches WHERE status = 'ACTIVE' AND restaurant_id = :restaurant ORDER BY code")
                .param("restaurant", restaurant.id()).query((rs, i) -> new BranchView(rs.getObject("id", UUID.class), rs.getString("code"), rs.getString("name")))
                .list();
    }
}
