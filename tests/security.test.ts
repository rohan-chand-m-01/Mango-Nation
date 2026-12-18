import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { requiresAdminMfa } from "../src/lib/operations/access";

const migration = readFileSync(join(process.cwd(), "supabase/migrations/20261218074913_phase6_rls_isolation_hardening.sql"), "utf8");
const mfaMigration = readFileSync(join(process.cwd(), "supabase/migrations/20261218080610_phase6_admin_mfa_enforcement.sql"), "utf8");

test("administrator access requires an AAL2 session", () => {
  assert.equal(requiresAdminMfa(["admin"], "aal1"), true);
  assert.equal(requiresAdminMfa(["admin"], null), true);
  assert.equal(requiresAdminMfa(["admin"], "aal2"), false);
  assert.equal(requiresAdminMfa(["customer"], "aal1"), false);
});

test("payment and shipment RLS policies require order ownership or admin role", () => {
  for (const policy of ["authorized_payments", "authorized_shipments"]) {
    const start = migration.indexOf(`create policy ${policy}`);
    assert.notEqual(start, -1, `${policy} exists`);
    const body = migration.slice(start, migration.indexOf("\n);", start) + 3);
    assert.match(body, /o\.user_id\s*=\s*\(select auth\.uid\(\)\)/i);
    assert.match(body, /public\.is_admin\(\)/i);
  }
});

test("internal RLS auto-enable helper is not an API RPC", () => {
  assert.match(migration, /revoke all on function public\.rls_auto_enable\(\) from public, anon, authenticated/i);
});

test("database admin helper requires AAL2, including through seller RPCs", () => {
  assert.match(mfaMigration, /auth\.jwt\(\)\s*->>\s*'aal'\)\s*=\s*'aal2'/i);
  assert.match(mfaMigration, /admin_role\.role\s*=\s*'admin'[\s\S]*?auth\.jwt\(\)\s*->>\s*'aal'\)\s*=\s*'aal2'/i);
});
