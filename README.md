# Care Connect AI (with SWASTHYA Hero Preview)

Full-stack healthcare assistant & emergency support application featuring:
- **Frontend (`src/`)**: React + Vite + Tailwind CSS v4 + React Router + Leaflet Map
- **Backend (`backend/`)**: Next.js 15 App Router API Routes (`/api/*`) with TypeScript & Zod validation
- **Database & Auth (`supabase/`)**: Supabase PostgreSQL schema with Row Level Security (RLS) & private storage bucket

## Quick Setup
1. Copy `.env.example` to `.env.local` in the project root and populate your keys:
   - `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
   - `GEMINI_API_KEY` (Google AI Studio Gemini API key)
   - `GOOGLE_MAPS_API_KEY` (Google Places API (New) & Geocoding API enabled)
   - `RESEND_API_KEY`, `EMAIL_FROM`, `EMERGENCY_ADMIN_EMAIL`, `VERIFIED_HOSPITAL_CONTACTS`
2. Apply `supabase/migrations/001_care_connect_schema.sql` in your Supabase SQL Editor (and optionally `supabase/seed_doctors.sql`).
3. Install dependencies and start both frontend (`127.0.0.1:5173`) and Next.js backend (`127.0.0.1:3001`):
   ```bash
   npm install
   npm --prefix backend install
   npm run dev
   ```
4. Verification commands:
   ```bash
   npm run typecheck
   npm run lint
   npm test
   npm run build
   ```
