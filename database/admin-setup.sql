-- Connect as a superuser (e.g., 'postgres')
-- Replace '***' with strong passwords

-- Create the application user with DML-only access
CREATE USER app_user WITH PASSWORD '***';

-- Create the migration user with DDL and DML access
CREATE USER migrator WITH PASSWORD '***';

-- **Crucial step for the migrator:**
-- Grant the CREATE privilege on the public schema.
GRANT CREATE ON SCHEMA public TO migrator;
-- Grant USAGE on the schema so the user can see and navigate to it.
GRANT USAGE ON SCHEMA public TO migrator;

-- Grant DML-only privileges to app_user
-- Revoke all privileges first for a clean slate
REVOKE ALL ON SCHEMA public FROM app_user;
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM app_user;

-- Grant DML access on current and future tables
GRANT USAGE ON SCHEMA public TO app_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO app_user;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO app_user;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE ON SEQUENCES TO app_user;


-- Grant all necessary privileges to the migrator user for existing objects
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO migrator;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO migrator;

-- Set default privileges for future objects the migrator creates
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL PRIVILEGES ON TABLES TO migrator;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL PRIVILEGES ON SEQUENCES TO migrator;

-- Grant app_user access to every new table created by migrator automatically 
ALTER DEFAULT PRIVILEGES FOR ROLE migrator GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO app_user;
