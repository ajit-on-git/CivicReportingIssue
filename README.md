# CivicConnect — Crowdsourced Civic Issue Reporting & Resolution System

**Smart India Hackathon (SIH) 2025 · Problem Statement SIH 25031**

CivicConnect is a full-stack MERN (MongoDB, Express.js, React, Node.js) municipal platform connecting **Citizens**, **Municipal Administrators**, and **Field Workers** through the complete civic issue lifecycle:

`Citizen Report → Admin Verification → Department & Worker Assignment → Field Resolution → Citizen Feedback`

---

## Technology Stack

- **Frontend**: React (Vite), Tailwind CSS, React Router DOM, Axios, React Context API, React Leaflet + OpenStreetMap, Recharts, Lucide React
- **Backend**: Node.js, Express.js, MongoDB Atlas + Mongoose (`2dsphere` geospatial index), JWT, bcryptjs, Cookie-Parser, Multer, Cloudinary, CORS, dotenv
- **Deployment Ready**: Frontend on Vercel, Backend on Render (`backend/server.js`), Database on MongoDB Atlas, Image Storage on Cloudinary

---

## Project Structure

```text
├── backend/
│   ├── config/
│   │   ├── cloudinary.js         # Cloudinary upload + confined local fallback
│   │   ├── db.js                 # MongoDB Atlas connection + local store fallback
│   │   └── localStore.js         # Persistent local JSON store for zero-config preview
│   ├── controllers/
│   │   ├── adminController.js
│   │   ├── authController.js
│   │   ├── complaintController.js
│   │   ├── feedbackController.js
│   │   └── workerController.js
│   ├── middleware/
│   │   ├── authMiddleware.js     # JWT + HTTP-only cookie + CSRF origin/header guard
│   │   ├── errorMiddleware.js    # Centralized JSON error handler
│   │   ├── roleMiddleware.js     # RBAC enforcement
│   │   └── uploadMiddleware.js   # Multer + MIME & magic-byte validation (5 MB max)
│   ├── models/
│   │   ├── Complaint.js          # GeoJSON Point + 2dsphere index + timeline
│   │   ├── Department.js
│   │   ├── Feedback.js           # Unique compound index { complaint, citizen }
│   │   └── User.js               # bcrypt pre-save hashing
│   ├── routes/
│   │   ├── adminRoutes.js
│   │   ├── authRoutes.js
│   │   ├── complaintRoutes.js
│   │   ├── feedbackRoutes.js
│   │   └── workerRoutes.js
│   ├── services/
│   │   ├── complaintService.js   # Workflow state transition rules
│   │   ├── dbAdapter.js          # Unified MongoDB / local persistence adapter
│   │   └── notificationService.js
│   ├── utils/
│   │   └── generateComplaintId.js
│   ├── app.js                    # Express app factory
│   ├── seed.js                   # MongoDB Atlas seed script (env-driven)
│   └── server.js                 # Standalone Render entry point
├── docs/
│   └── CivicConnect.postman_collection.json
├── src/                          # React + Vite frontend
│   ├── components/
│   ├── context/
│   ├── pages/
│   │   ├── admin/
│   │   ├── auth/
│   │   ├── citizen/
│   │   └── worker/
│   ├── routes/
│   ├── services/
│   └── types/
├── server.ts                     # Integrated full-stack server (port 3000)
└── .env.example
```

---

## REST API Reference

All endpoints return `{ success: boolean, message: string, data?: object }`.

### Authentication
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/auth/setup-status` | Public | Checks whether first-run Municipal Admin setup is available |
| `POST` | `/api/auth/setup-admin` | One-time | Initializes primary admin when `ADMIN_PASSWORD` is unset and no admin exists |
| `POST` | `/api/auth/register` | Public | Registers a new Citizen (`role` always forced to `citizen`) |
| `POST` | `/api/auth/login` | Public | Authenticates any role and sets an HTTP-only cookie + returns JWT |
| `POST` | `/api/auth/logout` | Public | Clears the authentication cookie |
| `GET` | `/api/auth/me` | Authenticated | Returns the active user profile |
| `PATCH` | `/api/auth/profile` | Authenticated | Updates `name`, `phone`, and `address` |

### Complaints
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/complaints/public` | Public | Sanitized city overview stats and map pins |
| `POST` | `/api/complaints` | Citizen | Submits a geo-tagged complaint (`multipart/form-data`, optional `image`) |
| `GET` | `/api/complaints/my` | Citizen | Paginated, searchable list of the citizen's own complaints |
| `GET` | `/api/complaints` | Admin | Paginated, searchable list of all complaints |
| `GET` | `/api/complaints/nearby` | Authenticated | Geospatial `$near` query (`lng`, `lat`, `radius` in meters) |
| `GET` | `/api/complaints/:id` | Owner / Assigned / Admin | Complaint detail with strict ownership and assignment verification |
| `PATCH` | `/api/complaints/:id/status` | Admin | Verifies (`verified`) or rejects (`rejected` + `rejectionReason`) complaint |
| `POST` | `/api/complaints/:id/assign` | Admin | Assigns `departmentId`, `workerId`, and `priority`, transitioning to `assigned` |

### Admin
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/admin/dashboard` | Admin | Summary counts, department workload, and recent complaints |
| `GET` | `/api/admin/workers` | Admin | Lists all field workers with active/resolved task counts |
| `POST` | `/api/admin/workers` | Admin | Provisions a new Field Worker account |
| `GET` | `/api/admin/departments` | Admin | Lists municipal departments and mapped categories |
| `POST` | `/api/admin/departments` | Admin | Creates a new department |
| `GET` | `/api/admin/analytics` | Admin | Full analytics (7-day trend, categories, departments, avg resolution time) |
| `GET` | `/api/admin/feedback` | Admin | Lists all citizen ratings and comments |

### Field Worker
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/worker/tasks` | Worker | Lists only complaints assigned to the authenticated worker |
| `PATCH` | `/api/worker/tasks/:id/start` | Worker | Transitions assigned task from `assigned` to `in_progress` |
| `PATCH` | `/api/worker/tasks/:id/resolve` | Worker | Uploads `resolutionImage` + `resolutionNotes` and marks `resolved` |

### Feedback
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/feedback` | Citizen | Submits 1–5 star rating and comment for own `resolved` complaint (once only) |
| `GET` | `/api/feedback/:complaintId` | Owner / Assigned / Admin | Retrieves feedback linked to a complaint |

---

## Local Development Setup

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Configure environment variables**
   Copy `.env.example` to `.env` and fill in your credentials (`MONGODB_URI`, `JWT_SECRET`, `CLOUDINARY_*`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`).
   *(In local development without `MONGODB_URI`, CivicConnect automatically initializes a persistent local store at `.data/civicconnect.json` and exposes the inline first-run Admin setup on `/login`.)*

3. **Run the full-stack server**
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000`.

4. **Seed MongoDB Atlas (optional when connecting a fresh Atlas cluster)**
   Ensure `MONGODB_URI`, `ADMIN_PASSWORD`, and `WORKER_INITIAL_PASSWORD` are set in `.env`, then run:
   ```bash
   npm run seed
   ```

---

## Production Deployment

- **Database (MongoDB Atlas)**: Create a free M0 cluster, allow your Render outbound IP / `0.0.0.0/0`, and copy the SRV connection string into `MONGODB_URI`.
- **Image Storage (Cloudinary)**: Add `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET` to your backend environment variables.
- **Backend (Render)**: Deploy as a Node Web Service with start command `node backend/server.js`, `NODE_ENV=production`, `CLIENT_URL=https://your-app.vercel.app`, and a strong `JWT_SECRET`.
- **Frontend (Vercel)**: Build command `npm run build`, output directory `dist`, environment variable `VITE_API_URL=https://your-backend.onrender.com/api`.

---

## Testing with Postman

Import `docs/CivicConnect.postman_collection.json` into Postman, set the `baseUrl` collection variable (`http://localhost:3000/api`), and run through the Auth, Citizen, Admin, Worker, and Feedback request folders in order.
