-- Base de datos de los avisos. Se crea una vez.
CREATE TABLE IF NOT EXISTS clave (id INTEGER PRIMARY KEY, privada TEXT NOT NULL, publica TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS avisos (destino TEXT PRIMARY KEY, horas TEXT NOT NULL, hasta INTEGER NOT NULL, proximo INTEGER NOT NULL, prueba INTEGER NOT NULL DEFAULT 0);
CREATE INDEX IF NOT EXISTS avisos_proximo ON avisos (proximo);
