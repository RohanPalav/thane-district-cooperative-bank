-- Run once on your own MySQL 8 as an administrator (root), after choosing a password below.
CREATE DATABASE IF NOT EXISTS tdcc_bank CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER IF NOT EXISTS 'tdcc_app'@'localhost' IDENTIFIED BY 'CHANGE_ME';
GRANT ALL PRIVILEGES ON tdcc_bank.* TO 'tdcc_app'@'localhost';
-- Lets "npm run db:harden" create the triggers that protect the audit log. This is a server-wide setting.
SET PERSIST log_bin_trust_function_creators = 1;
