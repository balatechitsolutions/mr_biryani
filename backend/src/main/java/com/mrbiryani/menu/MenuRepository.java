package com.mrbiryani.menu;

import java.math.BigDecimal;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class MenuRepository {

    public record Category(UUID id, String name, int sortOrder) {}

    public record Item(UUID id, UUID categoryId, String name, String description,
            BigDecimal price, BigDecimal taxRate, boolean available) {}

    private static final String ITEM_COLS =
            "id, category_id, name, description, price, tax_rate, is_available";

    private static Item mapItem(ResultSet rs, int i) throws SQLException {
        return new Item(rs.getObject("id", UUID.class), rs.getObject("category_id", UUID.class),
                rs.getString("name"), rs.getString("description"), rs.getBigDecimal("price"),
                rs.getBigDecimal("tax_rate"), rs.getBoolean("is_available"));
    }

    private final JdbcClient jdbc;
    private final com.mrbiryani.authorization.RestaurantContext restaurant;

    public MenuRepository(JdbcClient jdbc, com.mrbiryani.authorization.RestaurantContext restaurant) {
        this.jdbc = jdbc;
        this.restaurant = restaurant;
    }

    public List<Category> activeCategories() {
        return jdbc.sql("SELECT id, name, sort_order FROM menu_categories WHERE active AND restaurant_id = :restaurant ORDER BY sort_order, name")
                .param("restaurant", restaurant.id()).query((rs, i) -> new Category(rs.getObject("id", UUID.class), rs.getString("name"), rs.getInt("sort_order")))
                .list();
    }

    public List<Item> allItems() {
        return jdbc.sql("SELECT " + ITEM_COLS + " FROM menu_items WHERE category_id IN (SELECT id FROM menu_categories WHERE restaurant_id = :restaurant) ORDER BY name").param("restaurant", restaurant.id()).query(MenuRepository::mapItem).list();
    }

    public boolean categoryExists(UUID id) {
        return jdbc.sql("SELECT EXISTS (SELECT 1 FROM menu_categories WHERE id = :id AND restaurant_id = :restaurant)")
                .param("restaurant", restaurant.id()).param("id", id).query(Boolean.class).single();
    }

    public UUID insertCategory(String name, int sortOrder) {
        UUID id = UUID.randomUUID();
        jdbc.sql("INSERT INTO menu_categories (id, name, sort_order, restaurant_id) VALUES (:id, :name, :sort, :restaurant)")
                .param("restaurant", restaurant.id()).param("id", id).param("name", name).param("sort", sortOrder).update();
        return id;
    }

    public UUID insertItem(UUID categoryId, String name, String description, BigDecimal price,
            BigDecimal taxRate, boolean available) {
        UUID id = UUID.randomUUID();
        jdbc.sql("INSERT INTO menu_items (id, category_id, name, description, price, tax_rate, is_available) "
                + "VALUES (:id, :cat, :name, :desc, :price, :tax, :avail)")
                .param("id", id).param("cat", categoryId).param("name", name).param("desc", description)
                .param("price", price).param("tax", taxRate).param("avail", available).update();
        return id;
    }

    public int updatePrice(UUID itemId, BigDecimal price) {
        return jdbc.sql("UPDATE menu_items SET price = :price, updated_at = now() WHERE id = :id AND category_id IN (SELECT id FROM menu_categories WHERE restaurant_id = :restaurant)")
                .param("restaurant", restaurant.id()).param("price", price).param("id", itemId).update();
    }

    public int updateDetails(UUID itemId, String name, String description) {
        return jdbc.sql("UPDATE menu_items SET name = :n, description = :d, updated_at = now() WHERE id = :id AND category_id IN (SELECT id FROM menu_categories WHERE restaurant_id = :restaurant)")
                .param("restaurant", restaurant.id()).param("n", name).param("d", description).param("id", itemId).update();
    }

    public int updateAvailability(UUID itemId, boolean available) {
        return jdbc.sql("UPDATE menu_items SET is_available = :avail, updated_at = now() WHERE id = :id AND category_id IN (SELECT id FROM menu_categories WHERE restaurant_id = :restaurant)")
                .param("restaurant", restaurant.id()).param("avail", available).param("id", itemId).update();
    }

    public Optional<Item> findItem(UUID id) {
        return jdbc.sql("SELECT " + ITEM_COLS + " FROM menu_items WHERE id = :id AND category_id IN (SELECT id FROM menu_categories WHERE restaurant_id = :restaurant)")
                .param("restaurant", restaurant.id()).param("id", id).query(MenuRepository::mapItem).optional();
    }

    public List<Item> findItems(UUID branchId, Collection<UUID> ids) {
        return jdbc.sql("SELECT " + ITEM_COLS + " FROM menu_items WHERE id IN (:ids) AND category_id IN (SELECT c.id FROM menu_categories c JOIN branches b ON b.restaurant_id=c.restaurant_id WHERE b.id=:branch)")
                .param("branch", branchId).param("ids", ids).query(MenuRepository::mapItem).list();
    }
}
