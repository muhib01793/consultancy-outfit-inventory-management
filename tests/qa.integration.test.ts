import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Pool } from "pg";
import bcrypt from "bcryptjs";

const databaseUrl = process.env.DATABASE_URL ?? "";
const runId = `qa-${randomUUID().slice(0, 8)}`;

let pool: Pool;
const created = {
  userIds: [] as string[],
  roleIds: [] as string[],
  branchIds: [] as string[],
  warehouseIds: [] as string[],
  categoryIds: [] as string[],
  productIds: [] as string[],
  supplierIds: [] as string[],
  purchaseOrderIds: [] as string[],
  transferIds: [] as string[],
};

describe("QA database integration suite (consultancy_outfit_qa)", () => {
  beforeAll(async () => {
    if (!databaseUrl) {
      throw new Error("DATABASE_URL must be set from .env.qa via npm run test:qa.");
    }
    const parsed = new URL(databaseUrl);
    if (decodeURIComponent(parsed.pathname.replace(/^\//, "")) !== "consultancy_outfit_qa") {
      throw new Error("Refusing to run QA integration tests against non-QA database.");
    }
    pool = new Pool({ connectionString: databaseUrl });
    const check = await pool.query("SELECT current_database() AS db");
    if (check.rows[0]?.db !== "consultancy_outfit_qa") {
      throw new Error(`Connected to ${check.rows[0]?.db}, expected consultancy_outfit_qa.`);
    }
  });

  afterAll(async () => {
    if (!pool) return;
    if (created.transferIds.length) {
      await pool.query('DELETE FROM "StockMovement" WHERE "reference" LIKE $1', [`TR-${runId}%`]);
      await pool.query('DELETE FROM "StockTransfer" WHERE "id" = ANY($1::uuid[])', [created.transferIds]);
    }
    if (created.purchaseOrderIds.length) {
      await pool.query('DELETE FROM "StockMovement" WHERE "reference" LIKE $1', [`PO-${runId}%`]);
      await pool.query('DELETE FROM "PurchaseOrder" WHERE "id" = ANY($1::uuid[])', [created.purchaseOrderIds]);
    }
    if (created.warehouseIds.length) {
      await pool.query('DELETE FROM "StockMovement" WHERE "warehouseId" = ANY($1::uuid[])', [created.warehouseIds]);
      await pool.query('DELETE FROM "Inventory" WHERE "warehouseId" = ANY($1::uuid[])', [created.warehouseIds]);
      await pool.query('DELETE FROM "Warehouse" WHERE "id" = ANY($1::uuid[])', [created.warehouseIds]);
    }
    if (created.branchIds.length) {
      await pool.query('DELETE FROM "Branch" WHERE "id" = ANY($1::uuid[])', [created.branchIds]);
    }
    if (created.productIds.length) {
      await pool.query('DELETE FROM "Product" WHERE "id" = ANY($1::uuid[])', [created.productIds]);
    }
    if (created.categoryIds.length) {
      await pool.query('DELETE FROM "Category" WHERE "id" = ANY($1::uuid[])', [created.categoryIds]);
    }
    if (created.supplierIds.length) {
      await pool.query('DELETE FROM "Supplier" WHERE "id" = ANY($1::uuid[])', [created.supplierIds]);
    }
    if (created.userIds.length) {
      await pool.query('DELETE FROM "AuditLog" WHERE "actorId" = ANY($1::uuid[])', [created.userIds]);
      await pool.query('DELETE FROM "User" WHERE "id" = ANY($1::uuid[])', [created.userIds]);
    }
    if (created.roleIds.length) {
      await pool.query('DELETE FROM "Role" WHERE "id" = ANY($1::uuid[])', [created.roleIds]);
    }
    await pool.end();
  });

  it("verifies schema tables and migration history exist in consultancy_outfit_qa", async () => {
    const tables = await pool.query(`
      SELECT tablename FROM pg_tables
      WHERE schemaname = 'public'
        AND tablename IN ('User', 'Role', 'Branch', 'Warehouse', 'Product', 'Inventory', 'StockMovement', 'PurchaseOrder', 'StockTransfer', '_prisma_migrations')
    `);
    expect(tables.rowCount).toBe(10);
  });

  it("supports user, role, branch, warehouse, product, and inventory lifecycle", async () => {
    const userId = randomUUID();
    const roleId = randomUUID();
    const branchId = randomUUID();
    const warehouseAId = randomUUID();
    const warehouseBId = randomUUID();
    const categoryId = randomUUID();
    const productId = randomUUID();

    created.userIds.push(userId);
    created.roleIds.push(roleId);
    created.branchIds.push(branchId);
    created.warehouseIds.push(warehouseAId, warehouseBId);
    created.categoryIds.push(categoryId);
    created.productIds.push(productId);

    const passwordHash = await bcrypt.hash("QaTestPassword#2026", 10);
    await pool.query(
      'INSERT INTO "User" ("id", "name", "email", "passwordHash", "updatedAt") VALUES ($1, $2, $3, $4, CURRENT_TIMESTAMP)',
      [userId, `QA User ${runId}`, `${runId}@qa.local`, passwordHash],
    );
    await pool.query(
      'INSERT INTO "Role" ("id", "code", "name", "updatedAt") VALUES ($1, $2, $3, CURRENT_TIMESTAMP)',
      [roleId, `QA_ROLE_${runId}`, `QA Role ${runId}`],
    );
    await pool.query('INSERT INTO "UserRole" ("userId", "roleId") VALUES ($1, $2)', [userId, roleId]);
    await pool.query(
      'INSERT INTO "Branch" ("id", "code", "name", "updatedAt") VALUES ($1, $2, $3, CURRENT_TIMESTAMP)',
      [branchId, `QA-${runId}`, `QA Branch ${runId}`],
    );
    await pool.query(
      'INSERT INTO "Warehouse" ("id", "branchId", "name", "updatedAt") VALUES ($1, $2, $3, CURRENT_TIMESTAMP), ($4, $2, $5, CURRENT_TIMESTAMP)',
      [warehouseAId, branchId, `QA WH A ${runId}`, warehouseBId, `QA WH B ${runId}`],
    );
    await pool.query(
      'INSERT INTO "Category" ("id", "name", "updatedAt") VALUES ($1, $2, CURRENT_TIMESTAMP)',
      [categoryId, `QA Cat ${runId}`],
    );
    await pool.query(
      'INSERT INTO "Product" ("id", "sku", "name", "categoryId", "updatedAt") VALUES ($1, $2, $3, $4, CURRENT_TIMESTAMP)',
      [productId, `SKU-${runId}`, `QA Suit ${runId}`, categoryId],
    );

    // Opening stock 50, Damage -5, Return +2 => 47
    await pool.query(
      'INSERT INTO "Inventory" ("warehouseId", "productId", "quantity", "reorderLevel", "updatedAt") VALUES ($1, $2, 50, 10, CURRENT_TIMESTAMP)',
      [warehouseAId, productId],
    );
    await pool.query(
      'UPDATE "Inventory" SET "quantity" = "quantity" - 5 + 2 WHERE "warehouseId" = $1 AND "productId" = $2',
      [warehouseAId, productId],
    );
    const inv = await pool.query(
      'SELECT "quantity" FROM "Inventory" WHERE "warehouseId" = $1 AND "productId" = $2',
      [warehouseAId, productId],
    );
    expect(Number(inv.rows[0].quantity)).toBe(47);
  });
});
