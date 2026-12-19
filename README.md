# SprintFlow

A multi-tenant project management tool with role-based access and a Kanban task board.

**Stack:** React + Vite + TypeScript (frontend), Node.js + Express + TypeScript (backend), PostgreSQL + Prisma, JWT + bcrypt.

## Features (MVP, Phase 1)
- Signup / login with JWT sessions and bcrypt-hashed passwords
- Multi-tenant workspaces: each company's data is isolated; non-members get a 404
- Role-based access control: Admin, Project Manager, Developer
  - Admins invite members and delete projects
  - Admins and Project Managers create projects
  - Any member can add, move, and reassign tasks
  - Tasks can be deleted by their creator or by Admin / Project Manager
- Kanban board (To Do, In Progress, Done) with drag-and-drop and arrow buttons
- Assignees must belong to the same workspace

## Run locally

Prerequisites: Node 20+, Docker (or local PostgreSQL 16).

```bash
docker compose up -d                 # PostgreSQL on :5432

cd backend
cp .env.example .env                 # set JWT_SECRET to a long random string
npm install
npx prisma migrate dev               # creates the tables
npm run dev                          # API on http://localhost:4000

cd ../frontend
npm install
npm run dev                          # app on http://localhost:5173
```

## API overview

| Method | Path | Who |
|---|---|---|
| POST | /api/auth/signup, /api/auth/login | public |
| GET | /api/auth/me | logged in |
| GET / POST | /api/workspaces | logged in |
| GET | /api/workspaces/:id | members |
| POST | /api/workspaces/:id/members | Admin |
| GET / POST | /api/workspaces/:id/projects | members / Admin, PM |
| GET / DELETE | /api/projects/:id | members / Admin |
| GET / POST | /api/projects/:id/tasks | members |
| PATCH | /api/tasks/:id | members |
| DELETE | /api/tasks/:id | creator, Admin, PM |

## Roadmap
- [ ] Phase 2: Redis caching for boards
- [ ] Phase 3: Real-time updates with Socket.io
- [ ] Phase 4: Activity audit log
- [ ] Deployment (backend + database + frontend)
