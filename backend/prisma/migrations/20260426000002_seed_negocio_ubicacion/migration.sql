INSERT INTO "configuracion" ("clave", "valor", "updated_at")
VALUES ('negocio_ubicacion', 'CP. Ivochote-Echarate', NOW())
ON CONFLICT ("clave") DO NOTHING;
