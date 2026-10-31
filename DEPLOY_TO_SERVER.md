# Server Deployment Guide: Reflecting Changes to Production

This guide outlines how to pull the latest changes from Git and reflect the recent fixes (`workout.controller.ts`, `generate-plan.usecase.ts`, and database synchronization) on your production server (`178.128.124.121`).

---

> [!TIP]
> **Super Quick Deploy (Run directly from your local terminal):**
> ```bash
> ssh root@178.128.124.121 "cd /root/FIT-SENSE-MOBILE-APP && git pull origin main && cd apps/backend && npm run build && pm2 restart all"
> ```

---

## 📌 Summary of Changes Pushed to `main`
- **Backend**:
  - `apps/backend/src/modules/workout/presentation/controllers/workout.controller.ts`: Normalizes `/workouts` so every returned plan reflects the athlete's active `currentProgramName`.
  - `apps/backend/src/modules/workout/application/use-cases/generate-plan.usecase.ts`: Automatically synchronizes all preserved routine days to the active weekly program name on new plan generation.
- **Frontend**:
  - `apps/frontend/src/app/(customers)/(tabs)/workouts.tsx`: Aligns `weeklyProgramName` resolution with `currentProgramName`.
  - `apps/frontend/src/app/(customers)/(tabs)/history.tsx`: Fixes card unresponsiveness when switching between Weekly Performance and Workout Activity, and ensures weekly report headers match 1:1.
- **Database (Supabase)**:
  - All customer routines in the live Supabase PostgreSQL database have already been synchronized directly.

---

## 🚀 Step-by-Step Server Update Instructions

### 1. SSH into the Server
Open your terminal (PowerShell, Command Prompt, or Git Bash) and connect to your VPS:

```bash
ssh root@178.128.124.121
```

---

### 2. Navigate to the FitSense Repository Directory
Locate your project folder on the server (typically in `/root` or `/var/www`):

```bash
cd /root/FIT-SENSE-MOBILE-APP
# Or your specific path, e.g.:
# cd /var/www/fitsense
```

---

### 3. Pull the Latest Commit
Pull commit `9a6c9e8` (or the latest from `main`):

```bash
git pull origin main
```

*Verify you see:*
```text
Updating dbb7137..9a6c9e8
Fast-forward
 apps/backend/src/modules/workout/application/use-cases/generate-plan.usecase.ts |  5 +++++
 apps/backend/src/modules/workout/presentation/controllers/workout.controller.ts   |  2 +-
 apps/frontend/src/app/(customers)/(tabs)/history.tsx                              | 10 +++++++---
 apps/frontend/src/app/(customers)/(tabs)/workouts.tsx                            |  8 +++++++-
```

---

### 4. Build the Backend
Navigate to the backend directory, generate the Prisma client, and compile the NestJS build:

```bash
cd apps/backend
npm install
npx prisma generate
npm run build
```

---

### 5. Restart the Backend Process

Depending on how your server manages the NestJS process, run the appropriate restart command:

#### Option A: If using **PM2** (Most Common)
```bash
# Check the running process name
pm2 list

# Restart the backend process (replace 'backend' or 'fitsense-backend' with your process name)
pm2 restart backend
# or:
pm2 restart all

# Check live logs to confirm clean startup
pm2 logs backend --lines 30
```

#### Option B: If using **systemd** service
```bash
sudo systemctl restart fitsense-backend
# Or:
sudo systemctl restart backend

# Verify status
sudo systemctl status fitsense-backend
```

#### Option C: If using **Docker Compose**
```bash
# From the repository root
cd /root/FIT-SENSE-MOBILE-APP
docker compose restart backend
# Or rebuild container if needed:
docker compose up -d --build backend
```

---

### 6. Verify the Live API
Run a quick health check or curl to confirm the server is responding:

```bash
curl -I https://api.178.128.124.121.sslip.io
```

---

## 📱 How to Reflect Changes in the Mobile App

Since your mobile frontend files (`history.tsx` and `workouts.tsx`) were updated:

### 1. In Local Expo Dev Client / Metro Bundler
If Metro is currently running (`npm run start:wifi`):
1. Focus your terminal running Metro in `apps/frontend`.
2. Press **`r`** to force a complete JavaScript reload.
3. Or on your Android/iOS device: shake the phone and tap **Reload**.

### 2. If Generating a Standalone Production APK / Build (EAS)
If you distribute production APKs to users:
```bash
cd apps/frontend
npx eas-cli build --platform android --profile production
```

---

## ⚡ Quick Copy-Paste One-Liners

Choose the one that best fits your workflow:

### Option 1: Run Directly from Your Local Computer (No interactive SSH needed)
Run this single command in your local PowerShell or Git Bash to pull, build, and restart the server automatically:

```bash
ssh root@178.128.124.121 "cd /root/FIT-SENSE-MOBILE-APP && git pull origin main && cd apps/backend && npm run build && pm2 restart all"
```

---

### Option 2: Fastest Quick Pull (When already inside the server terminal)
Since only TypeScript code was modified (no new `package.json` dependencies), you can skip `npm install` and deploy in under 5 seconds:

```bash
cd /root/FIT-SENSE-MOBILE-APP && git pull origin main && cd apps/backend && npm run build && pm2 restart all
```

---

### Option 3: Full Clean Pull & Restart (Prisma + Build + PM2 Logs)
```bash
cd /root/FIT-SENSE-MOBILE-APP && git pull origin main && cd apps/backend && npm install && npx prisma generate && npm run build && pm2 restart all && pm2 logs --lines 20
```

---

### Option 4: Path-Agnostic Quick Pull (Works from any subfolder on the server)
```bash
cd $(git rev-parse --show-toplevel) && git pull origin main && cd apps/backend && npm run build && pm2 restart all
```

