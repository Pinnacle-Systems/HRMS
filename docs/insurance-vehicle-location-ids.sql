-- insurance_vehicles: replace state and city NAMES already saved with their master ids.
-- PostgreSQL. No columns are added or changed: varchar(100) holds a UUID.
-- Assumes states(id, name) and cities(id, name, state_id). Master tables are only read.

-- 0. Check the column names before going on.
SELECT table_name, column_name, data_type
  FROM information_schema.columns
 WHERE table_name IN ('states', 'cities', 'insurance_vehicles')
   AND column_name IN ('id', 'name', 'state_id', 'state', 'city')
 ORDER BY table_name, column_name;

BEGIN;

CREATE TABLE insurance_vehicles_location_backup AS
  SELECT id, state, city FROM insurance_vehicles;

-- 1. State first, because a city is matched within its state.
--    A name matching more than one record is left as it is.
UPDATE insurance_vehicles v
   SET state = s.id::text
  FROM states s
 WHERE lower(trim(v.state)) = lower(trim(s.name))
   AND (SELECT count(*) FROM states x WHERE lower(trim(x.name)) = lower(trim(s.name))) = 1;

-- 2. City.
UPDATE insurance_vehicles v
   SET city = c.id::text
  FROM cities c
 WHERE c.state_id::text = v.state
   AND lower(trim(v.city)) = lower(trim(c.name))
   AND (SELECT count(*) FROM cities x
         WHERE x.state_id = c.state_id AND lower(trim(x.name)) = lower(trim(c.name))) = 1;

COMMIT;

-- 3. Rows still holding a name: open them with Edit, pick State and City, and save.
SELECT id, state, city
  FROM insurance_vehicles
 WHERE (coalesce(state, '') <> '' AND state !~* '^[0-9a-f-]{36}$')
    OR (coalesce(city, '') <> '' AND city !~* '^[0-9a-f-]{36}$');
