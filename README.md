# SprintFlow

A multi-tenant project management tool with role-based access, a live Kanban board, and an audit trail.

**Live demo:** https://sprint-flow-ten-zeta.vercel.app
**API:** https://sprintflow-0qjy.onrender.com/api/health

> Demo ke liye naya account banayein. Free hosting ki wajah se backend 15 minute inactive rehne par sleep ho jata hai, pehli request mein 30 to 60 second lag sakte hain.

**Stack:** React 19, Vite, TypeScript, Express 5, Prisma 6, PostgreSQL, Redis, Socket.io, JWT, bcrypt.

## Features

- **Auth:** Signup and login with JWT sessions (7 days) and bcrypt-hashed passwords
- **Multi-tenant workspaces:** each company's data is isolated. Non-members get a 404, so they cannot even confirm that a resource exists.
- **Role-based access control:** Admin, Project Manager, Developer
  - Admins invite members and delete projects
  - Admins and Project Managers create projects
  - Any member can add, move, and reassign tasks
  - Tasks can be deleted by their creator, an Admin, or a Project Manager
  - Assignees must belong to the same workspace
- **Kanban board:** To Do, In Progress, Done. Drag and drop, plus arrow buttons, with optimistic updates.
- **Redis caching:** board and project list reads use cache-aside with a 60 second TTL. Writes invalidate the cache. The app keeps working if Redis is down.
- **Real-time updates:** Socket.io pushes task changes to everyone viewing the same project. Socket connections are authenticated with the same JWT, and joining a project room requires membership.
- **Activity audit log:** every task create, move, edit, and delete, plus project create and delete, is saved with the actor and time. The log is shown as a live feed on the board and survives project deletion.

## Architecture

```
Browser (Vercel)
   │  REST /api/*            (fetch + Bearer JWT)
   │  WebSocket /socket.io   (JWT in handshake)
   ▼
Express + Socket.io (Render)
   │                 │
   ▼                 ▼
PostgreSQL (Neon)   Redis (Upstash)
via Prisma          cache only
```

## Run locally

Prerequisites: Node 22+ and PostgreSQL 16 (local install, or Docker with `docker compose up -d`).

```bash
cd backend
cp .env.example .env                 # set DATABASE_URL, JWT_SECRET, and optionally REDIS_URL
npm install
npx prisma migrate dev               # creates the tables
npm run dev                          # API + realtime on http://localhost:4000

cd ../frontend
npm install
npm run dev                          # app on http://localhost:5173
```

`REDIS_URL` is optional. Without it, caching is skipped and the app still works.

## Environment variables

**Backend**

| Name | Example | Notes |
|---|---|---|
| `DATABASE_URL` | `postgresql://user:pass@host/db?sslmode=require` | PostgreSQL connection string |
| `JWT_SECRET` | 64 random hex characters | Never commit this |
| `REDIS_URL` | `rediss://default:...@host:6379` | Optional. Use the TCP URL, not REST |
| `CLIENT_URL` | `http://localhost:5173` | Frontend origin, used for CORS and Socket.io |
| `PORT` | `4000` | Set automatically on Render |

**Frontend**

| Name | Example | Notes |
|---|---|---|
| `VITE_API_URL` | `https://sprintflow-0qjy.onrender.com` | Empty in local dev (Vite proxies `/api`) |

## Deployment

| Part | Service |
|---|---|
| Frontend | Vercel (root directory `frontend`) |
| Backend | Render web service (root directory `backend`, build `npm install && npm run build`, start `npm start`) |
| Database | Neon PostgreSQL |
| Cache | Upstash Redis |

`npm start` runs `prisma migrate deploy` before the server starts, so migrations apply on every deploy.

## API overview

| Method | Path | Who |
|---|---|---|
| POST | `/api/auth/signup`, `/api/auth/login` | Public |
| GET | `/api/auth/me` | Logged in |
| GET / POST | `/api/workspaces` | Logged in |
| GET | `/api/workspaces/:id` | Members |
| POST | `/api/workspaces/:id/members` | Admin |
| GET / POST | `/api/workspaces/:id/projects` | Members / Admin, PM |
| GET / DELETE | `/api/projects/:id` | Members / Admin |
| GET | `/api/projects/:id/activity` | Members |
| GET / POST | `/api/projects/:id/tasks` | Members |
| PATCH | `/api/tasks/:id` | Members |
| DELETE | `/api/tasks/:id` | Creator, Admin, PM |
| GET | `/api/health` | Public (shows Redis status) |

## Tests

End-to-end browser tests use Playwright. See [`tests/e2e/README.md`](tests/e2e/README.md).

## Roadmap

- [x] Phase 1: Auth, workspaces, RBAC, projects, Kanban board
- [x] Phase 2: Redis caching for boards and project lists
- [x] Phase 3: Real-time board updates with Socket.io
- [x] Phase 4: Activity audit log
- [x] Phase 5: Deployment (Vercel, Render, Neon, Upstash)
