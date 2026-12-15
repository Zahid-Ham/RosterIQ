# Firebase Setup Guide

Live Firestore verification is **not yet executed** because no Firebase project credentials are configured locally. Phase 01 local development uses `REPOSITORY_BACKEND=in_memory`.

## Required Manual Steps for Live Firebase / Production

1. **Create a Firebase project** in the Firebase Console.
2. **Enable Cloud Firestore** (Native mode, choose a region close to Render backend).
3. **Enable Firebase Authentication → Anonymous** sign-in provider (used for zero-credential public demo isolation).
4. **Generate backend service account credentials** (Project Settings → Service Accounts → Generate new private key). Never commit this JSON file.
5. **Configure backend environment variables** (in Render secrets or local `.env`):
   - `APP_ENV=production`
   - `REPOSITORY_BACKEND=firestore`
   - `FIREBASE_PROJECT_ID=<your-project-id>`
   - `GOOGLE_APPLICATION_CREDENTIALS=/path/to/service-account.json` (or platform secret mount)
   - `CORS_ORIGINS=https://<your-vercel-domain>`
6. **Configure Firestore Security Rules** to block direct client access if the backend is the sole data gateway:
   ```text
   rules_version = '2';
   service cloud.firestore {
     match /databases/{database}/documents {
       match /{document=**} {
         allow read, write: if false;
       }
     }
   }
   ```
7. **Frontend Firebase public config** (for Anonymous Auth in Phase 05 deployment): configure `VITE_FIREBASE_*` keys on Vercel — never put Admin credentials or `GROQ_API_KEY` in `VITE_*`.
