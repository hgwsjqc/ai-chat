-- 方案 B：本机 PostgreSQL 上创建与 docker-compose / .env.example 同名的库。
-- 在 psql 里先连到默认库再执行，例如：
--   psql -U postgres -d postgres -f scripts/create-ai_chat-database.sql
-- 若提示 database "ai_chat" already exists，说明库已存在，可忽略。

CREATE DATABASE ai_chat;
