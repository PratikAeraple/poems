# Maintenance

- Check app/database status and logs using commands in `DEPLOYMENT.md`.
- Backups run from `poems-backup.timer` at 03:15 Toronto time. Inspect systemd status/journal after each run; the service is not considered successful just because the timer fired.
- Keep the runtime directory outside Git and preserve its 0600/0700 permissions.
- Deploy only a clean, tested commit. `scripts/deploy.sh` retains prior immutable image tags. Database schema rollback is not automatic.
- Run `npm ci`, `npm run lint`, `npm run typecheck`, `npm run test:unit`, `npm run build`, E2E against a disposable Postgres DB, and `npm audit --audit-level=high` before release.
- Do not prune Docker images or volumes globally. No reboot is required for an application deploy.
