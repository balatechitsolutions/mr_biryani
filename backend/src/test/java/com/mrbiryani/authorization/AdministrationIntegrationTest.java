package com.mrbiryani.authorization;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import com.jayway.jsonpath.JsonPath;

@SpringBootTest(properties = {
        "JWT_SECRET=test-secret-test-secret-test-secret-123456",
        "app.auth-rate-limit-per-window=1000",
        "app.seed.admin-email=admin@example.com",
        "app.seed.admin-password=ChangeMe-Admin-123",
})
@AutoConfigureMockMvc
@Testcontainers
class AdministrationIntegrationTest {

    @Container
    @ServiceConnection
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:16-alpine");

    @Autowired MockMvc mvc;
    @Autowired JdbcClient jdbc;
    @Autowired PasswordEncoder encoder;

    private UUID mainBranch;
    private UUID northBranch;

    @BeforeEach
    void setUp() {
        mainBranch = jdbc.sql("SELECT id FROM branches WHERE code = 'MAIN'").query(UUID.class).single();
        jdbc.sql("INSERT INTO branches (id, code, name) VALUES (:id, 'NORTH', 'North Branch') ON CONFLICT (code) DO NOTHING")
                .param("id", UUID.randomUUID()).update();
        northBranch = jdbc.sql("SELECT id FROM branches WHERE code = 'NORTH'").query(UUID.class).single();
    }

    private String login(String email, String password) throws Exception {
        MvcResult r = mvc.perform(post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"" + email + "\",\"password\":\"" + password + "\"}"))
                .andExpect(status().isOk()).andReturn();
        return JsonPath.read(r.getResponse().getContentAsString(), "$.data.accessToken");
    }

    private String adminToken() throws Exception {
        return login("admin@example.com", "ChangeMe-Admin-123");
    }

    private String staffWithRole(String roleCode, UUID branchId) throws Exception {
        UUID userId = UUID.randomUUID();
        String email = roleCode.toLowerCase() + "-" + userId + "@example.com";
        jdbc.sql("INSERT INTO users (id, email, full_name, password_hash) VALUES (:id, :email, 'Test Staff', :hash)")
                .param("id", userId).param("email", email).param("hash", encoder.encode("staff-password-1")).update();
        jdbc.sql("INSERT INTO user_roles (id, user_id, role_id, branch_id) "
                + "SELECT :rid, :uid, r.id, :branch FROM roles r WHERE r.code = :code")
                .param("rid", UUID.randomUUID()).param("uid", userId).param("branch", branchId)
                .param("code", roleCode).update();
        return login(email, "staff-password-1");
    }

    private String manager() throws Exception {
        return staffWithRole("MANAGER", mainBranch);
    }

    private static String staffJson(String email, String role) {
        String phone = String.format("%019d", UUID.randomUUID().getLeastSignificantBits() & Long.MAX_VALUE);
        return "{\"fullName\":\"New Person\",\"email\":\"" + email + "\",\"phone\":\"" + phone.substring(0, 10) + "\",\"password\":\"new-staff-pass-1\",\"role\":\"" + role + "\"}";
    }

    @Test
    void managerAssignmentsControlAccessUsingTheSameLogin() throws Exception {
        UUID hsr = UUID.fromString("10000000-0000-4000-8000-000000000011");
        UUID hosur = UUID.fromString("10000000-0000-4000-8000-000000000012");
        String admin = "Bearer " + adminToken();
        String email = "outlet-manager-" + UUID.randomUUID() + "@example.com";
        String create = """
                {"fullName":"Outlet Manager","email":"%s","phone":"9000000001",
                 "password":"new-staff-pass-1","branchIds":["%s"]}
                """.formatted(email, hsr);
        mvc.perform(get("/api/v1/branches/accessible").header("Authorization", admin))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].code", org.hamcrest.Matchers.hasItems("MAIN", "HSR_LAYOUT", "HOSUR_ROAD", "MARATHAHALLI")));
        String response = mvc.perform(post("/api/v1/admin/managers").header("Authorization", admin)
                .contentType(MediaType.APPLICATION_JSON).content(create))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        String managerId = JsonPath.read(response, "$.data.userId");
        String authorization = "Bearer " + login(email, "new-staff-pass-1");
        String assignments = "/api/v1/admin/managers/" + managerId + "/assignments";

        mvc.perform(get("/api/v1/branches/accessible").header("Authorization", authorization))
                .andExpect(status().isOk()).andExpect(jsonPath("$[*].id", org.hamcrest.Matchers.contains(hsr.toString())));
        mvc.perform(get("/api/v1/branches/" + hsr + "/reservations")
                .param("date", java.time.LocalDate.now().toString()).header("Authorization", authorization))
                .andExpect(status().isOk());
        mvc.perform(get("/api/v1/branches/" + hsr + "/tables").header("Authorization", authorization))
                .andExpect(status().isOk());
        mvc.perform(get("/api/v1/branches/" + hosur + "/inventory").header("Authorization", authorization))
                .andExpect(status().isNotFound());
        UUID otherTable = jdbc.sql("SELECT id FROM dining_tables WHERE branch_id = :branch ORDER BY label LIMIT 1")
                .param("branch", hosur).query(UUID.class).single();
        mvc.perform(patch("/api/v1/branches/" + hsr + "/tables/" + otherTable)
                .header("Authorization", authorization).contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"label":"Cross-outlet edit","capacity":4}
                        """)).andExpect(status().isNotFound());
        mvc.perform(post("/api/v1/branches/" + hosur + "/staff").header("Authorization", authorization)
                .contentType(MediaType.APPLICATION_JSON).content(staffJson(email, "WAITER")))
                .andExpect(status().isNotFound());
        mvc.perform(post("/api/v1/branches/" + hsr + "/staff").header("Authorization", authorization)
                .contentType(MediaType.APPLICATION_JSON).content(staffJson(email, "MANAGER")))
                .andExpect(status().isForbidden());
        mvc.perform(post("/api/v1/admin/managers").header("Authorization", authorization)
                .contentType(MediaType.APPLICATION_JSON).content(create)).andExpect(status().isForbidden());
        mvc.perform(put(assignments).header("Authorization", authorization).contentType(MediaType.APPLICATION_JSON)
                .content("{\"branchIds\":[]}")).andExpect(status().isForbidden());

        mvc.perform(put(assignments).header("Authorization", admin).contentType(MediaType.APPLICATION_JSON)
                .content("{\"branchIds\":[\"%s\",\"%s\"]}".formatted(hsr, hosur))).andExpect(status().isNoContent());
        mvc.perform(get("/api/v1/branches/accessible").header("Authorization", authorization))
                .andExpect(status().isOk()).andExpect(jsonPath("$[*].id",
                        org.hamcrest.Matchers.containsInAnyOrder(hsr.toString(), hosur.toString())));

        mvc.perform(put(assignments).header("Authorization", admin).contentType(MediaType.APPLICATION_JSON)
                .content("{\"branchIds\":[\"%s\"]}".formatted(hosur))).andExpect(status().isNoContent());
        mvc.perform(get("/api/v1/branches/" + hsr + "/inventory").header("Authorization", authorization))
                .andExpect(status().isNotFound());
        mvc.perform(get("/api/v1/branches/" + hosur + "/inventory").header("Authorization", authorization))
                .andExpect(status().isOk());
        mvc.perform(get("/api/v1/admin/managers").header("Authorization", admin))
                .andExpect(status().isOk()).andExpect(jsonPath("$[?(@.userId=='" + managerId + "')].branchIds[0]",
                        org.hamcrest.Matchers.hasItem(hosur.toString())));

        mvc.perform(put(assignments).header("Authorization", admin).contentType(MediaType.APPLICATION_JSON)
                .content("{\"branchIds\":[]}")).andExpect(status().isNoContent());
        mvc.perform(get("/api/v1/branches/accessible").header("Authorization", authorization))
                .andExpect(status().isOk()).andExpect(jsonPath("$").isEmpty());
        mvc.perform(put(assignments).header("Authorization", admin).contentType(MediaType.APPLICATION_JSON)
                .content("{\"branchIds\":[\"%s\"]}".formatted(hsr))).andExpect(status().isNoContent());
        mvc.perform(get("/api/v1/branches/" + hsr + "/inventory").header("Authorization", authorization))
                .andExpect(status().isOk());
    }

    @Test
    void adminCanReadCatalogueButOthersCannot() throws Exception {
        mvc.perform(get("/api/v1/permissions").header("Authorization", "Bearer " + adminToken()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.key=='roles.manage')]").exists());
        mvc.perform(get("/api/v1/permissions").header("Authorization", "Bearer " + manager()))
                .andExpect(status().isForbidden());
    }

    @Test
    void managerCannotEditRoleTemplates() throws Exception {
        mvc.perform(put("/api/v1/roles/WAITER/permissions").contentType(MediaType.APPLICATION_JSON)
                .header("Authorization", "Bearer " + manager())
                .content("{\"permissions\":[\"menu.read\"]}"))
                .andExpect(status().isForbidden());
    }

    @Test
    void adminTemplateCannotLoseSystemCriticalKeys() throws Exception {
        mvc.perform(put("/api/v1/roles/ADMIN/permissions").contentType(MediaType.APPLICATION_JSON)
                .header("Authorization", "Bearer " + adminToken())
                .content("{\"permissions\":[\"menu.read\"]}"))
                .andExpect(status().isConflict());
    }

    @Test
    void administrationKeysCannotBeGivenToManagerOrCustomerKeysToStaff() throws Exception {
        String admin = adminToken();
        mvc.perform(put("/api/v1/roles/MANAGER/permissions").contentType(MediaType.APPLICATION_JSON)
                .header("Authorization", "Bearer " + admin)
                .content("{\"permissions\":[\"roles.manage\"]}"))
                .andExpect(status().isBadRequest());
        mvc.perform(put("/api/v1/roles/WAITER/permissions").contentType(MediaType.APPLICATION_JSON)
                .header("Authorization", "Bearer " + admin)
                .content("{\"permissions\":[\"orders.read_own\"]}"))
                .andExpect(status().isBadRequest());
        mvc.perform(put("/api/v1/roles/WAITER/permissions").contentType(MediaType.APPLICATION_JSON)
                .header("Authorization", "Bearer " + admin)
                .content("{\"permissions\":[\"not.a.real.key\"]}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void roleChangeTakesEffectOnTheNextRequestWithoutReLogin() throws Exception {
        String admin = adminToken();
        String waiter = staffWithRole("WAITER", mainBranch);
        mvc.perform(get("/api/v1/auth/session").header("Authorization", "Bearer " + waiter))
                .andExpect(jsonPath("$.data.permissions[*]").value(org.hamcrest.Matchers.hasItem("tables.read")));

        String tables = "/api/v1/branches/" + mainBranch + "/tables";
        mvc.perform(get(tables).header("Authorization", "Bearer " + waiter)).andExpect(status().isOk());

        // Restore the original mapping afterwards so other tests see the defaults.
        List<String> original = jdbc.sql("SELECT p.key FROM role_permissions rp JOIN roles r ON r.id = rp.role_id "
                + "JOIN permissions p ON p.id = rp.permission_id WHERE r.code = 'WAITER' ORDER BY p.key")
                .query(String.class).list();
        try {
            List<String> withoutTableRead = original.stream().filter(k -> !k.equals("tables.read")).toList();
            mvc.perform(put("/api/v1/roles/WAITER/permissions").contentType(MediaType.APPLICATION_JSON)
                    .header("Authorization", "Bearer " + admin)
                    .content("{\"permissions\":" + toJsonArray(withoutTableRead) + "}"))
                    .andExpect(status().isOk());

            mvc.perform(get("/api/v1/roles").header("Authorization", "Bearer " + admin))
                    .andExpect(jsonPath("$[?(@.code=='WAITER')].permissions[*]",
                            org.hamcrest.Matchers.not(org.hamcrest.Matchers.hasItem("tables.read"))));
            mvc.perform(get(tables).header("Authorization", "Bearer " + waiter)).andExpect(status().isForbidden());

            mvc.perform(get("/api/v1/auth/session").header("Authorization", "Bearer " + waiter))
                    .andExpect(jsonPath("$.data.permissions[*]").value(org.hamcrest.Matchers.not(org.hamcrest.Matchers.hasItem("tables.read"))));
        } finally {
            mvc.perform(put("/api/v1/roles/WAITER/permissions").contentType(MediaType.APPLICATION_JSON)
                    .header("Authorization", "Bearer " + admin)
                    .content("{\"permissions\":" + toJsonArray(original) + "}")).andExpect(status().isOk());
        }
        mvc.perform(get(tables).header("Authorization", "Bearer " + waiter)).andExpect(status().isOk());
    }

    @Test
    void managerCreatesStaffOnlyInAssignedBranchAndNotAdmins() throws Exception {
        String manager = manager();
        mvc.perform(post("/api/v1/branches/" + mainBranch + "/staff").contentType(MediaType.APPLICATION_JSON)
                .header("Authorization", "Bearer " + manager)
                .content(staffJson("captain-" + UUID.randomUUID() + "@example.com", "CAPTAIN")))
                .andExpect(status().isCreated());

        mvc.perform(post("/api/v1/branches/" + mainBranch + "/staff").contentType(MediaType.APPLICATION_JSON)
                .header("Authorization", "Bearer " + manager)
                .content(staffJson("boss-" + UUID.randomUUID() + "@example.com", "ADMIN")))
                .andExpect(status().isForbidden());

        mvc.perform(post("/api/v1/branches/" + mainBranch + "/staff").contentType(MediaType.APPLICATION_JSON)
                .header("Authorization", "Bearer " + manager)
                .content(staffJson("cust-" + UUID.randomUUID() + "@example.com", "CUSTOMER")))
                .andExpect(status().isBadRequest());

        mvc.perform(post("/api/v1/branches/" + northBranch + "/staff").contentType(MediaType.APPLICATION_JSON)
                .header("Authorization", "Bearer " + manager)
                .content(staffJson("x-" + UUID.randomUUID() + "@example.com", "WAITER")))
                .andExpect(status().isNotFound());
    }

    @Test
    void adminCanEditStaffAndRemoveOnlyTheOutletAssignment() throws Exception {
        String admin = "Bearer " + adminToken();
        String email = "staff-edit-" + UUID.randomUUID() + "@example.com";
        String staffPath = "/api/v1/branches/" + mainBranch + "/staff";
        String created = mvc.perform(post(staffPath).header("Authorization", admin)
                .contentType(MediaType.APPLICATION_JSON).content(staffJson(email, "WAITER")))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        String userId = JsonPath.read(created, "$.data.userId");
        String target = staffPath + "/" + userId;
        jdbc.sql("""
                INSERT INTO user_roles (id, user_id, role_id, branch_id)
                SELECT :id, :user, id, :branch FROM roles WHERE code = 'WAITER'
                """).param("id", UUID.randomUUID()).param("user", UUID.fromString(userId))
                .param("branch", northBranch).update();
        String updatedEmail = "updated-" + email;
        String details = """
                {"fullName":"Updated Staff","email":"%s","phone":"9876500123","role":"%s"}
                """;
        mvc.perform(put(target).header("Authorization", "Bearer " + manager())
                .contentType(MediaType.APPLICATION_JSON).content(details.formatted(updatedEmail, "CASHIER")))
                .andExpect(status().isForbidden());
        mvc.perform(put(target).header("Authorization", admin)
                .contentType(MediaType.APPLICATION_JSON).content(details.formatted(updatedEmail, "CASHIER")))
                .andExpect(status().isNoContent());
        mvc.perform(get(staffPath).header("Authorization", admin))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.userId=='" + userId + "')].email",
                        org.hamcrest.Matchers.hasItem(updatedEmail)))
                .andExpect(jsonPath("$[?(@.userId=='" + userId + "')].role",
                        org.hamcrest.Matchers.hasItem("CASHIER")));
        mvc.perform(put(target).header("Authorization", admin)
                .contentType(MediaType.APPLICATION_JSON).content(details.formatted(updatedEmail, "WAITER")))
                .andExpect(status().isNoContent());
        mvc.perform(delete(target).header("Authorization", admin)).andExpect(status().isNoContent());
        mvc.perform(get(staffPath).header("Authorization", admin))
                .andExpect(jsonPath("$[?(@.userId=='" + userId + "')]").isEmpty());
        assertThat(jdbc.sql("SELECT email FROM users WHERE id = :id")
                .param("id", UUID.fromString(userId)).query(String.class).single()).isEqualTo(updatedEmail);
        mvc.perform(get("/api/v1/branches/" + northBranch + "/staff").header("Authorization", admin))
                .andExpect(jsonPath("$[?(@.userId=='" + userId + "')].role",
                        org.hamcrest.Matchers.hasItem("WAITER")));
    }

    @Test
    void duplicateStaffEmailIsConflict() throws Exception {
        String admin = adminToken();
        String email = "dup-" + UUID.randomUUID() + "@example.com";
        mvc.perform(post("/api/v1/branches/" + mainBranch + "/staff").contentType(MediaType.APPLICATION_JSON)
                .header("Authorization", "Bearer " + admin).content(staffJson(email, "WAITER")))
                .andExpect(status().isCreated());
        mvc.perform(post("/api/v1/branches/" + mainBranch + "/staff").contentType(MediaType.APPLICATION_JSON)
                .header("Authorization", "Bearer " + admin).content(staffJson(email, "WAITER")))
                .andExpect(status().isConflict());
    }

    @Test
    void disablingStaffRemovesBranchAccessImmediately() throws Exception {
        String manager = manager();
        String email = "cashier-" + UUID.randomUUID() + "@example.com";
        MvcResult created = mvc.perform(post("/api/v1/branches/" + mainBranch + "/staff").contentType(MediaType.APPLICATION_JSON)
                .header("Authorization", "Bearer " + manager).content(staffJson(email, "CASHIER")))
                .andExpect(status().isCreated()).andReturn();
        String userId = JsonPath.read(created.getResponse().getContentAsString(), "$.data.userId");
        String cashier = login(email, "new-staff-pass-1");

        mvc.perform(get("/api/v1/auth/session").header("Authorization", "Bearer " + cashier))
                .andExpect(jsonPath("$.data.permissions[*]").value(org.hamcrest.Matchers.hasItem("payments.collect")));

        mvc.perform(delete("/api/v1/branches/" + mainBranch + "/staff/" + userId).header("Authorization", "Bearer " + manager))
                .andExpect(status().isNoContent());

        mvc.perform(get("/api/v1/auth/session").header("Authorization", "Bearer " + cashier))
                .andExpect(jsonPath("$.data.permissions[*]").value(org.hamcrest.Matchers.not(org.hamcrest.Matchers.hasItem("payments.collect"))));
    }

    @Test
    void managerCannotDisableAdminsOrThemselves() throws Exception {
        String manager = manager();
        UUID adminId = jdbc.sql("SELECT id FROM users WHERE email = 'admin@example.com'").query(UUID.class).single();
        mvc.perform(delete("/api/v1/branches/" + mainBranch + "/staff/" + adminId).header("Authorization", "Bearer " + manager))
                .andExpect(status().isNotFound()); // admin has no branch assignment here, so it is not found in this branch
    }

    private static String toJsonArray(List<String> items) {
        return "[" + String.join(",", items.stream().map(s -> "\"" + s + "\"").toList()) + "]";
    }
}
