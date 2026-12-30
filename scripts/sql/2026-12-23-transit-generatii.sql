-- Ford Transit împărțit pe generații, ca Sprinter / Sprinter 906 / Sprinter 907:
-- fiecare generație e un model, iar compatibilitățile (anii) trec sub modelul lor.
--   TRANSIT MK3-MK5  1986–2000
--   TRANSIT MK6-MK7  2000–2014
--   TRANSIT MK8      din 2014
--
-- Stocurile, prețurile și documentele nu sunt atinse: piesele rămân legate de aceleași
-- compatibilități. Singura excepție e soclul de stop /86-14/, care se leagă de ambele
-- generații, ca piesele comune Sprinter ↔ LT. E o singură instrucțiune: totul sau nimic.
-- Rulată a doua oară se oprește, fiindcă modelul TRANSIT nu mai există.
-- Înainte: ramură de backup în Neon. După: publicarea codului, care golește cache-ul.
DO $$
DECLARE
  transit "CarModel"%ROWTYPE;
  generation RECORD;
  leftover "VehicleFitment"%ROWTYPE;
  target TEXT;
  old_fitment TEXT;
  new_fitment TEXT;
  products_before BIGINT;
  stock_before BIGINT;
  warehouse_before BIGINT;
BEGIN
  SELECT cm.* INTO STRICT transit
  FROM "CarModel" cm JOIN "Brand" b ON b.id = cm."brandId"
  WHERE b.name = 'FORD' AND cm.name = 'TRANSIT'
  FOR UPDATE OF cm;

  SELECT COUNT(*), COALESCE(SUM(stock), 0) INTO products_before, stock_before FROM "Product";
  SELECT COALESCE(SUM(quantity), 0) INTO warehouse_before FROM "WarehouseStock";

  FOR generation IN
    SELECT * FROM (VALUES
      ('TRANSIT MK3-MK5', 1986, 2000),
      ('TRANSIT MK6-MK7', 2000, 2014),
      ('TRANSIT MK8',     2014, NULL)
    ) AS g(name, first, last)
  LOOP
    INSERT INTO "CarModel" (id, "brandId", name, "createdAt", "updatedAt")
    VALUES (gen_random_uuid()::text, transit."brandId", generation.name, now(), now())
    RETURNING id INTO target;

    -- Trece doar intervalul care încape întreg într-o generație.
    UPDATE "VehicleFitment"
    SET "carModelId" = target,
        label = replace(label, 'FORD TRANSIT ', 'FORD ' || generation.name || ' '),
        "labelRu" = replace("labelRu", 'FORD TRANSIT ', 'FORD ' || generation.name || ' '),
        "updatedAt" = now()
    WHERE "carModelId" = transit.id
      AND "yearStart" >= generation.first
      AND CASE
        WHEN generation.last IS NULL THEN "yearOpenEnded"
        ELSE NOT "yearOpenEnded" AND "yearEnd" <= generation.last
      END;
  END LOOP;

  -- Rămâne exact un interval peste două generații; orice altceva oprește totul.
  SELECT * INTO STRICT leftover FROM "VehicleFitment" WHERE "carModelId" = transit.id;
  IF leftover."yearStart" <> 1986 OR leftover."yearEnd" <> 2014 THEN
    RAISE EXCEPTION 'Interval neașteptat: %', leftover.label;
  END IF;
  SELECT id INTO STRICT old_fitment FROM "VehicleFitment" WHERE label = 'FORD TRANSIT MK3-MK5 /86-00/';
  SELECT id INTO STRICT new_fitment FROM "VehicleFitment" WHERE label = 'FORD TRANSIT MK6-MK7 /00-14/';
  INSERT INTO "ProductFitment" ("productId", "fitmentId")
  SELECT pf."productId", f.id
  FROM "ProductFitment" pf CROSS JOIN (VALUES (old_fitment), (new_fitment)) AS f(id)
  WHERE pf."fitmentId" = leftover.id
  ON CONFLICT DO NOTHING;
  UPDATE "Product" SET "fitmentId" = old_fitment, "updatedAt" = now() WHERE "fitmentId" = leftover.id;
  DELETE FROM "VehicleFitment" WHERE id = leftover.id;
  DELETE FROM "CarModel" WHERE id = transit.id;

  IF (SELECT COUNT(*) FROM "Product") <> products_before
    OR (SELECT COALESCE(SUM(stock), 0) FROM "Product") <> stock_before
    OR (SELECT COALESCE(SUM(quantity), 0) FROM "WarehouseStock") <> warehouse_before
  THEN
    RAISE EXCEPTION 'Totalurile s-au schimbat; nu s-a salvat nimic.';
  END IF;
END $$;
