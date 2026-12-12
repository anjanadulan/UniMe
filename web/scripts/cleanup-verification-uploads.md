# Student ID upload cleanup

## Activation

1. Review and apply `drizzle/0006_verification_uploads.sql` through the normal
   migration workflow **before** updating the app. The table starts empty.
   In-flight photos from before the upgrade must be re-uploaded if not yet
   submitted. Existing submitted reviews keep their references.
2. Deploy the app with its private `ID_PROOFS` R2 binding and `DATABASE_URL`
   pointing to the same environment. The app expires unsubmitted upload tickets
   after one hour. New uploads opportunistically run a cleanup batch; rejection
   and account closure also try to clear this user's retired objects.
3. **Separately deploy and activate** `scripts/cleanup-verification-uploads.ts`
   as a scheduled-only Cloudflare Worker. The existing Vinext web Worker is a
   fetch handler and does not register this job. Bundle from the web project
   using its TypeScript path aliases, the app's compatibility date and
   `nodejs_compat`. Set its `DATABASE_URL` secret for the same database and
   bind `ID_PROOFS` to the same private bucket as the web app. Grant only
   the access required to read verification references, read/update/delete
   upload tickets and remove objects. No HTTP route or cron bearer token is
   needed. Never connect a staging database to a production bucket.
4. Configure a Cron Trigger on that Worker for `*/5 * * * *` (UTC). Its default
   export's `scheduled()` runs one batch of at most 50 objects. Monitor errors
   and the number of overdue rows. Increase cadence if the backlog grows.
   Confirm in staging with synthetic photos that abandoned uploads disappear,
   a submitted photo survives a run, and a failed deletion succeeds on retry.

## Safety and recovery

- Ticket expiry prevents submission even when the job has not run; physical
  deletion depends on the job or another application cleanup pass. A failed
  batch remains retired and becomes eligible for retry after five minutes.
  An interrupted upload is tracked before the R2 write. Cleanup tickets survive
  account removal until R2 deletion succeeds.
- Review submission locks and consumes the ticket in the same transaction as
  the pending review. Cleanup skips locked tickets and excludes every referenced
  object, regardless of review status. Do not set an age-only lifecycle rule on
  the shared `student-id-proofs/` prefix: active reviews may outlive a ticket.
- No bucket scan or automatic backfill is performed. Untracked legacy objects
  need a separately approved inventory and ownership/reference check. Resolve
  unexpected key warnings manually without putting ID photos or keys in logs.
- Closing an account is not full erasure. It does not remove sign-in identities,
  verification history, messages, usage or audit records. Any broader purge or
  retention policy needs a separate product decision.
