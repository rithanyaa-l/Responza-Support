# Responza

Customer-support reply templates for the PSG support team: find a reply from a customer message or screenshot, manage templates, and keep training videos and documents beside them. React frontend, Express + TypeScript API, MongoDB.

```
responza/
├── backend/                 Express + TypeScript API (MongoDB via Mongoose, GridFS for files)
│   ├── src/
│   │   ├── config/          env validation, MongoDB connection, permissions, startup (indexes + first admin)
│   │   ├── middleware/      auth (JWT, roles, permissions), validation, rate limits, error handler
│   │   ├── models/          User, Template, TemplateTrash (undo copies), MediaFile (GridFS file + details), AiFeedback
│   │   ├── modules/
│   │   │   ├── auth/        login, refresh (httpOnly cookie), logout, profile, password
│   │   │   ├── users/       Manage access: accounts, roles, per-user permissions (admin only)
│   │   │   ├── templates/   CRUD, filters, summary/coverage, star, usage, import/export, delete + undo
│   │   │   ├── match/       local matcher, AI suggestion (Anthropic SDK), feedback
│   │   │   └── media/       streaming uploads to GridFS, range streaming, signed file links
│   │   ├── scripts/         resetAdmin (recover a lost admin password)
│   │   └── tests/           API tests (Vitest + Supertest + in-memory MongoDB)
│   └── .env.example
└── frontend/                React 18 + Vite + TypeScript
    ├── public/logo.png
    └── src/
        ├── api/             fetch client (token refresh), typed endpoints
        ├── auth/            session context, permission checks (useCan)
        ├── components/      icons, toast, modal, dropdown/combobox/tag input
        ├── features/        match (Find a reply), templates, media (learning hub), home, admin
        ├── layout/          header, hero, footer, help, profile
        ├── pages/           home, login
        └── styles/app.css   Responza stylesheet
```

## Requirements

- **Node.js 20.11+** – https://nodejs.org (LTS installer, or the portable zip)
- **MongoDB Community Server 7+** – https://www.mongodb.com/try/download/community (installer as a Windows service, or the portable zip). It must listen on `mongodb://127.0.0.1:27017`.

Check Node is on your PATH (open a **new** terminal after installing):

```bash
node --version
```

## First-time setup (once per machine)

Run everything from the project folder `C:\responza`.

**1. Install the packages** for the backend and the frontend:

```bash
npm run install:all
```

**2. Create the backend config** from the example:

```bash
copy backend\.env.example backend\.env
```

Open `backend\.env` and set:

| Setting | What to put |
|---|---|
| `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `JWT_FILE_SECRET` | Three **different** random strings, 32+ characters each |
| `ADMIN_NAME` | Name of the first admin (shown on templates they create) |
| `ADMIN_EMAIL` | Email the first admin signs in with |
| `ADMIN_PASSWORD` | Password of the first admin: 8+ characters with letters and numbers |
| `ANTHROPIC_API_KEY` | Optional. Leave empty to turn AI suggestions off. The key stays on the server. |

One way to generate a random secret:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

That's all: there is no seed step. When the backend starts it creates the database indexes, and **if the database has no admin yet** it creates the admin from `ADMIN_NAME` / `ADMIN_EMAIL` / `ADMIN_PASSWORD`. Templates, videos and documents start empty; add them in the app (or import a JSON/CSV file).

### How the ADMIN_* settings behave

- They are used **only when no active admin exists** (a new database, or every admin was disabled or demoted).
- If `ADMIN_EMAIL` already belongs to someone (for example an agent), that account is **promoted** to admin and keeps its own password; no duplicate is created.
- Once an admin exists, **changing these values does nothing** to existing accounts. Change names, emails, roles and passwords in the app (**Manage access**, **My profile**), or use `npm run reset-admin` (below).
- If no admin exists and these values are missing, the backend stops with a message telling you to set them.

## Run the app (every time)

You need **three terminals**. Start them in this order and leave them open.

**Terminal 1 – MongoDB.** Skip this step if MongoDB is installed as a Windows service (it is already running). With the portable build:

```bash
C:\Users\Admin\tools\mongodb\bin\mongod.exe --dbpath C:\Users\Admin\tools\mongo-data --bind_ip 127.0.0.1
```

Wait for `Waiting for connections` in the output.

**Terminal 2 – backend API** (http://localhost:4000):

```bash
cd C:\responza\backend
```

```bash
npm run dev
```

Wait for `MongoDB connected` and `Responza API listening on http://localhost:4000`.

**Terminal 3 – frontend** (http://localhost:5173):

```bash
cd C:\responza\frontend
```

```bash
npm run dev
```

**Open http://localhost:5173** in your browser. To stop the app, press **Ctrl+C** in each terminal.

## Sign in

There is **no public sign-up**. The first account is the admin from `backend\.env`:

| | |
|---|---|
| **Email** | the `ADMIN_EMAIL` value in `backend\.env` |
| **Password** | the `ADMIN_PASSWORD` value in `backend\.env` (the value when that admin was first created) |

The password is deliberately not written in this README. To see it, open `backend\.env`, or run this from `C:\responza`:

```bash
findstr ADMIN_ backend\.env
```

After signing in:

1. Open **My profile** and set a new password.
2. Open **Manage access** and create accounts for your teammates. Give each person a temporary password; they change it in **My profile**. Use **Permissions** on a row to limit what an agent can do.

### Forgot the admin password?

Put the admin email and a new password in `ADMIN_EMAIL` / `ADMIN_PASSWORD` in `backend\.env`, make sure MongoDB is running, then:

```bash
npm run reset-admin
```

This makes that account an active admin with the new password (creating it if needed) and signs it out everywhere. In production (built code) use `npm --prefix backend run reset-admin:prod`.

## Deleting and Undo

- Deleting a template removes it from the `templates` collection **immediately**.
- So that **Undo** works, a copy is kept in the `templatetrashes` collection for 10 minutes; MongoDB then removes it automatically (TTL index). Nothing deleted stays in the database after that.
- Deleting a video or document removes its record and the stored file (GridFS) at once; there is no undo for files.

## How videos and documents are stored

Files use MongoDB **GridFS**, which always uses two collections:

| Collection | Holds |
|---|---|
| `media.files` | **One record per upload**: file name, size, upload date, and in `metadata` the app's details (kind, title, module, uploader, related files, SHA-256 fingerprint) |
| `media.chunks` | The file's bytes, split into 255 KB pieces that belong to one `media.files` record (a 800 KB video = 4 chunks) |

These are not duplicates: one describes the file, the other holds its content.

Uploads have no restrictions: any file type, any number of files at once, the same file may be uploaded again, and there is no size limit unless you set `MAX_VIDEO_MB` / `MAX_DOCUMENT_MB` in `backend/.env` (0 = no limit). Files are always served with a sandboxing Content-Security-Policy, so an uploaded HTML or SVG file cannot run scripts. Only common formats can be previewed in the app (MP4/WebM video, PDF, Word, Excel, text, images); other files show a "preview not available" note.

## Roles and Manage access

Admins manage people from **Manage access** in the top menu: add accounts, set **Access** (Admin or Agent), disable or re-enable accounts, reset passwords, and set **Permissions** for each agent.

- **Admins** always have every permission, including Manage access. To restrict someone, set their Access to Agent.
- **Agents** start with the Agent defaults (✔ below). Click **Permissions** on an agent's row to tick or untick individual permissions for that person; the row then shows "Custom". **Reset to Agent defaults** undoes it.
- Changes apply on the person's next action: the server reads current permissions from the database on every request, and the page refreshes its view when the browser tab regains focus. Buttons a person cannot use are hidden.

| Permission | Agent default | Admin |
|---|---|---|
| Find a reply, copy, share, star *(always allowed)* | ✔ | ✔ |
| Create templates | ✔ | ✔ |
| Edit templates | ✔ | ✔ |
| Delete own templates | ✔ | ✔ |
| Delete any template | – | ✔ |
| Import templates | – | ✔ |
| Export templates | ✔ | ✔ |
| Upload videos and documents | ✔ | ✔ |
| Delete own files | ✔ | ✔ |
| Delete any file | – | ✔ |
| Use AI suggestions | ✔ | ✔ |
| Manage access (users, roles, permissions) | – | ✔ (admins only, cannot be granted to agents) |

The permission list lives in `backend/src/config/permissions.ts`.

## Troubleshooting

| Problem | Cause and fix |
|---|---|
| `node` or `npm` "is not recognized" | The terminal was opened before Node was added to PATH. Close VS Code completely and reopen it, or reload PATH in that terminal: `$env:Path = [Environment]::GetEnvironmentVariable('Path','Machine') + ';' + [Environment]::GetEnvironmentVariable('Path','User')` |
| MongoDB: `DBPathInUse ... mongod.lock` | MongoDB is already running. Use the running one, or stop it first (`Stop-Process -Name mongod`). |
| Backend: `MongoServerSelectionError` / `ECONNREFUSED 127.0.0.1:27017` | MongoDB is not running. Start it (Terminal 1). |
| Backend exits with `Invalid environment configuration` | A value in `backend\.env` is missing or invalid (secrets need 32+ characters; in production they must not be the example values and must differ). The message names the setting. |
| Backend exits with `No admin account exists yet` | The database has no active admin. Set `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` in `backend\.env` and start again. |
| Warning `SEED_ADMIN_* settings are no longer used` | Rename them in `backend\.env` to `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`. |
| `Port 4000/5173 is already in use` | Another copy is running. Close the other terminal, or stop it with `Get-NetTCPConnection -LocalPort 4000 -State Listen \| ForEach-Object { Stop-Process -Id $_.OwningProcess }` |
| "Incorrect email or password" | The email has no account yet, or the password is wrong. See "Sign in" above. |
| "These templates can no longer be restored" | The 10-minute undo time has passed; the template is permanently deleted. |
| AI suggestion never appears | `ANTHROPIC_API_KEY` is empty, or your admin removed your "Use AI suggestions" permission. |

## Tests and checks

```bash
npm test
```

```bash
npm run typecheck
```

The backend tests download a MongoDB binary the first time (mongodb-memory-server).

## Production

1. `npm run build` builds `backend/dist` and `frontend/dist`.
2. In `backend/.env` set `NODE_ENV=production`, `FRONTEND_DIST=../frontend/dist`, `CORS_ORIGINS` to the public URL, real `JWT_*` secrets (the server refuses example or identical secrets in production) and the `ADMIN_*` values for the first admin.
3. Start with `npm --prefix backend start`, under a process manager (PM2 or a Windows service) and behind HTTPS. The first start creates the indexes and the admin.

The API then serves the UI from the same origin, so the refresh cookie stays first-party (`Secure`, `HttpOnly`, `SameSite=Strict`). Health check: `GET /api/health`.
