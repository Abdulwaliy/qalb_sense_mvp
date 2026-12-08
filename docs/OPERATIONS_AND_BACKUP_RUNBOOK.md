# QalbSense — Operations, Monitoring, Backup & Rollback Runbook

## 1. Uptime & Cold-Start Prevention (Render Free Tier)
- Configure a free **UptimeRobot** or **Better Stack** HTTP monitor pinging:
  - `GET https://qalb-sense-mvp.onrender.com/health` every **10–14 minutes**
  - Expected response: `HTTP 200` with `{"status":"ok"}`
- This both alerts on downtime AND prevents the ~31s Render free-tier cold start.

## 2. Privacy-Safe Error Alerting
- The backend includes `server/errorMonitor.js` (`reportServerError`), which logs structured `[MONITOR]` JSON without ever recording journal text, prompts, or tokens.
- To receive instant Slack / Discord / webhook alerts on `5xx` server errors, set `ERROR_WEBHOOK_URL` in Render Environment Variables.

## 3. Firestore Backup & Restoration Procedure
All sensitive user records (`journals`, `moods`, `reflections`, `askHistory`, `weeklyDigests`) are stored as client-side AES-256-GCM ciphertext (`enc:v1:...`).

### Export (Scheduled or Pre-Release Backup)
```bash
# Requires Google Cloud CLI (gcloud) authenticated to your Firebase project
gcloud firestore export gs://<your-backup-bucket>/qalbsense-backups/$(date +%Y-%m-%d) \
  --project=qalbsense-mvp
```

### Restore (Disaster Recovery)
```bash
gcloud firestore import gs://<your-backup-bucket>/qalbsense-backups/<YYYY-MM-DD> \
  --project=qalbsense-mvp
```
> **Note:** Because user entries are encrypted with each user's independent Vault v2 Master Key (wrapped in `/users/{uid}`), restoring `/users` alongside content collections preserves full user decryptability.

## 4. Production Rollback Procedures

### Backend (Render)
1. Open Render Dashboard → **qalb-sense-mvp** → **Events / Deploys**.
2. Click **Rollback to this deploy** on the last known-good commit (instant zero-code rollback).
3. Or revert via Git: `git revert <bad-sha> && git push origin main`.

### Frontend (GitHub Pages)
1. Check `Actions` tab on `https://github.com/Abdulwaliy/qalb_sense_mvp/actions` for the last passing deploy workflow.
2. Revert the commit on `main` (`git revert <bad-sha> && git push origin main`) to re-publish the previous clean static bundle to `https://abdulwaliy.github.io/qalb_sense_mvp`.
