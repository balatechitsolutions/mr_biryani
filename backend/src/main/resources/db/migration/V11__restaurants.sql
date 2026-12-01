CREATE TABLE restaurants (id uuid PRIMARY KEY, code varchar(32) UNIQUE NOT NULL, name varchar(160) NOT NULL, gstin varchar(15), address text);
INSERT INTO restaurants (id,code,name) VALUES ('10000000-0000-4000-8000-000000000001','MR_BIRYANI','Mr. Biryani'), ('10000000-0000-4000-8000-000000000002','KAILASAM','Kailasam Veg Restaurant');
ALTER TABLE branches ADD COLUMN restaurant_id uuid NOT NULL DEFAULT '10000000-0000-4000-8000-000000000001' REFERENCES restaurants(id);
ALTER TABLE menu_categories ADD COLUMN restaurant_id uuid NOT NULL DEFAULT '10000000-0000-4000-8000-000000000001' REFERENCES restaurants(id);
ALTER TABLE menu_categories DROP CONSTRAINT menu_categories_name_key;
ALTER TABLE menu_categories ADD UNIQUE (restaurant_id,name);
CREATE INDEX branches_restaurant_idx ON branches(restaurant_id);
INSERT INTO branches(id,code,name,restaurant_id) VALUES ('10000000-0000-4000-8000-000000000003','KAILASAM_BTM','Kailasam BTM','10000000-0000-4000-8000-000000000002');
