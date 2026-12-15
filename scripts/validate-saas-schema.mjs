import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";

const schema = JSON.parse(await readFile(new URL("../saas/SCHEMA.json", import.meta.url), "utf8"));
assert.equal(schema.version, 1);
assert.equal(schema.status, "design-baseline-not-production");
assert.ok(Array.isArray(schema.tenantCollections));
assert.ok(schema.tenantCollections.includes("orders"));
assert.ok(schema.tenantCollections.includes("customers"));
assert.ok(schema.tenantCollections.includes("auditLogs"));
assert.deepEqual(schema.membership.fields.role.values, ["owner", "admin", "manager", "staff"]);
assert.ok(schema.invariants.some(x => x.includes("client-provided businessId")));
assert.ok(schema.invariants.some(x => x.includes("owner, role, planId, status")));
console.log("SaaS schema validation passed.");
