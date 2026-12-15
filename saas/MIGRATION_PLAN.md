# Existing Manager migration plan

## Goal

Bring the existing Smart Business Manager into the SaaS platform as the first business tenant without changing the live application or losing its existing data.

## Current status

Planning only. No Firebase data has been read, copied, moved, deleted, or modified by this plan. No production Firestore rules have been changed.

## Steps

1. Identify the actual production Firebase project, current collection layout, owner UID, team members, and data volumes. Verify these from the project owner and Firebase console; do not assume a project ID from old notes is still authoritative.
2. Create a separate staging Firebase project with equivalent indexes and test rules.
3. Export a backup of the current production data and verify that the backup can be read.
4. Create a staging business record and membership mapping for the verified owner.
5. Transform legacy records into businesses/{businessId}/... paths while preserving original document IDs and timestamps where possible.
6. Compare source and destination counts, order totals, paid/due totals, profit calculations, customer counts, and representative records.
7. Test the web client and Android client against staging, including offline/reconnect and multi-device sync.
8. Rehearse rollback to the existing production application.
9. Obtain explicit approval for a maintenance window and final migration.
10. Only then migrate production, verify, and keep the legacy backup read-only for the agreed retention period.

## Must not do

- Do not migrate directly from browser localStorage without user-reviewed export.
- Do not delete or overwrite legacy collections during initial cutover.
- Do not change the live Firestore rules as part of a schema experiment.
- Do not assume every old order belongs to one tenant until ownership is confirmed.
