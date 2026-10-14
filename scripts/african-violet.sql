-- Run once in DBeaver on the local floracle database.
-- default_photo_url is NULL on purpose (the app has the photo bundled for now).
INSERT INTO plant
  (id, common_name, species, default_photo_url,
   moisture_min, moisture_max, temp_min, temp_max, light_min, light_max)
VALUES
('eafe3fe2-3e96-58eb-87fd-d8b7982d68f5', 'African violet', 'Saintpaulia ionantha', NULL, 40, 65, 18, 27, 5000, 13000)
ON CONFLICT (id) DO NOTHING;
