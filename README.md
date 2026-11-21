# Quiet Notes Web

Small React interface for the Secure Notes API. It includes registration/login, private note CRUD, public post creation and browsing, and admin views for users, all notes, and interest groups.

## Run locally

1. Install Node.js 20 or newer.
2. Copy `.env.example` to `.env`. Set `VITE_API_URL` to the backend API base URL (default `http://localhost:5000/api`).
3. Install and start:

   ```sh
   npm install
   npm run dev
   ```

Vite prints the local site URL, normally `http://localhost:5173`.

## Deploy

Deploy this directory as the Vercel project root. Set `VITE_API_URL` to the deployed backend URL plus `/api`, for example `https://your-api.example.com/api`. Set the backend's `FRONTEND_URL` to the deployed site origin so the API's CORS policy allows the browser app.

The admin user's id is available from the current user's `/api/auth/me` response; use that id in the Public posts tab to browse their public posts.
