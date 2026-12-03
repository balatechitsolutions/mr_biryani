package com.mrbiryani.authorization;
import java.util.UUID;
import org.springframework.stereotype.Component;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;
import com.mrbiryani.common.ApiException;
@Component
public class RestaurantContext {
    private final JdbcClient jdbc;
    public RestaurantContext(JdbcClient jdbc) { this.jdbc = jdbc; }
    public UUID id() {
        String code = null;
        if (RequestContextHolder.getRequestAttributes() instanceof ServletRequestAttributes attrs)
            code = attrs.getRequest().getHeader("X-Restaurant-Code");
        if (code == null || code.isBlank()) code = "MR_BIRYANI";
        return jdbc.sql("SELECT id FROM restaurants WHERE code = :code").param("code", code.trim().toUpperCase(java.util.Locale.ROOT)).query(UUID.class).optional().orElseThrow(() -> ApiException.notFound("Restaurant not found"));
    }
    public void requireMenuPermission(UUID user, String... keys) {
        boolean allowed = jdbc.sql("""
            SELECT EXISTS (SELECT 1 FROM user_roles ur JOIN roles r ON r.id=ur.role_id
            JOIN role_permissions rp ON rp.role_id=r.id JOIN permissions p ON p.id=rp.permission_id
            LEFT JOIN branches b ON b.id=ur.branch_id
            WHERE ur.user_id=:u AND ur.is_active AND p.key IN (:keys)
            AND ((ur.branch_id IS NULL AND r.code='ADMIN') OR (b.restaurant_id=:restaurant AND b.status='ACTIVE')))
            """).param("u",user).param("keys",java.util.List.of(keys)).param("restaurant",id()).query(Boolean.class).single();
        if (!allowed) throw ApiException.forbidden("Restaurant menu access denied");
    }
}
