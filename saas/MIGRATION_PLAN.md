# Existing Manager migration plan

**Status: planning only.** No production data has been read, copied, moved or deleted by this plan.

## Steps
1. Verify production Firebase project, collection layout, owner UID, team members and data volume.
2. Create a separate staging Firebase project with equivalent indexes and test rules.
3. Export a production backup and verify it can be read/restored.
4. Create a staging business and membership mapping for the verified owner.
5. Copy/transform legacy records while preserving source IDs and timestamps where possible.
6. Reconcile source and destination counts, order totals, paid/due totals, profit calculations and representative records.
7. Test web and Android clients, offline/reconnect and multi-device sync.
8. Rehearse rollback to the existing Manager.
9. Obtain explicit approval for a maintenance window and final migration.
10. Only then consider production cutover; retain the legacy backup read-only for the agreed period.

## Never
- Migrate directly from browser localStorage without reviewed export.
- Delete or overwrite legacy collections during initial cutover.
- Change live Firestore rules as part of a schema experiment.
- Assume every legacy order belongs to one tenant before ownership is confirmed.
