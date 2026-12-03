DO $$
DECLARE
    matched_count INTEGER;
BEGIN
    SELECT COUNT(*)
    INTO matched_count
    FROM menu_items mi
    JOIN menu_categories mc ON mc.id = mi.category_id
    JOIN restaurants r ON r.id = mc.restaurant_id
    WHERE r.code = 'KAILASAM'
      AND mc.name IN (
          'South Indian Breakfast',
          'Dosa Varieties',
          'Vegetarian Starters',
          'Meals and Rice',
          'Chaats',
          'Beverages'
      )
      AND mi.tax_rate = 5.00;

    IF matched_count <> 24 THEN
        RAISE EXCEPTION
            'Expected 24 Kailasam items, found %',
            matched_count;
    END IF;

    UPDATE menu_items mi
    SET is_available = TRUE,
        updated_at = NOW()
    FROM menu_categories mc
    JOIN restaurants r ON r.id = mc.restaurant_id
    WHERE mi.category_id = mc.id
      AND r.code = 'KAILASAM'
      AND mc.name IN (
          'South Indian Breakfast',
          'Dosa Varieties',
          'Vegetarian Starters',
          'Meals and Rice',
          'Chaats',
          'Beverages'
      );
END $$;
