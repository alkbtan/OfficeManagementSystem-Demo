# TestFlyQA - Office Management System

Internal full-stack Office Management System built with React, TypeScript, Material UI, ASP.NET Core (.NET 10), and PostgreSQL 16.

## Quick Start (Docker Compose - Recommended for IT)

1. Update POSTGRES_PASSWORD in docker-compose.yml (both db and backend services).
2. Run from the project root directory:
    docker compose up -d --build
3. Access the system:
    - Web UI: http://<server-ip>:8080
    - API Swagger: http://<server-ip>:5149/swagger

## Default Login Credentials
Change default passwords immediately after first login.
- Admin: kinoura.youssef / P@ssw0rd@1234
- Admin: admin / P@ssw0rd@Admin

## Persistent Volumes
- postgres_data: PostgreSQL database files.
- uploads_data: Uploaded attachments (/app/wwwroot/uploads).

