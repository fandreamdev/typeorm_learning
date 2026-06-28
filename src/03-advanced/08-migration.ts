/**
 * ============================================================
 * 高级 08：迁移（Migration）—— 生产环境管理表结构变更的正确方式
 * ============================================================
 *
 * 核心概念：
 *  - synchronize:true 会自动改表，但它危险（可能丢数据），仅限开发。
 *  - 生产环境用迁移：把每次结构变更写成带 up()/down() 的迁移类，
 *    可版本化、可回滚、可在团队间同步。
 *  - 本例用代码方式演示迁移的运行与回滚（真实项目通常用 CLI 生成迁移文件）。
 *
 * CLI 用法（仅作参考，本文件不依赖）：
 *   生成： typeorm migration:generate ./src/migrations/Init -d ./datasource.ts
 *   执行： typeorm migration:run -d ./datasource.ts
 *   回滚： typeorm migration:revert -d ./datasource.ts
 *
 * 运行：npx ts-node src/03-advanced/08-migration.ts
 */

import "reflect-metadata";
import { DataSource, MigrationInterface, QueryRunner, Table } from "typeorm";
import { dbConfig } from "../shared/db-config";

// ===== 一个迁移类：建表 =====
// up() 应用变更；down() 撤销变更（回滚时调用）。二者要互为逆操作。
class CreateProductTable1700000000000 implements MigrationInterface {
  name = "CreateProductTable1700000000000"; // 迁移名（会记入 migrations 表）

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.createTable(
      new Table({
        name: "mig_product",
        columns: [
          { name: "id", type: "int", isPrimary: true, isGenerated: true, generationStrategy: "increment" },
          { name: "name", type: "varchar", length: "100" },
          { name: "price", type: "int", default: 0 },
        ],
      }),
      true // ifNotExist
    );
    console.log("  ⬆️  [up] 已创建表 mig_product");
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable("mig_product");
    console.log("  ⬇️  [down] 已删除表 mig_product");
  }
}

// ===== 第二个迁移：给表加一列 =====
class AddStockColumn1700000000001 implements MigrationInterface {
  name = "AddStockColumn1700000000001";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query("ALTER TABLE mig_product ADD COLUMN stock INT NOT NULL DEFAULT 0");
    console.log("  ⬆️  [up] 已为 mig_product 增加 stock 列");
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query("ALTER TABLE mig_product DROP COLUMN stock");
    console.log("  ⬇️  [down] 已移除 stock 列");
  }
}

const dataSource = new DataSource({
  ...dbConfig,
  synchronize: false, // 关键：迁移模式下绝不开 synchronize
  logging: false,
  entities: [],
  migrations: [CreateProductTable1700000000000, AddStockColumn1700000000001],
  migrationsTableName: "typeorm_migrations", // 记录已执行迁移的表
});

async function main() {
  await dataSource.initialize();

  // 先确保干净环境（演示用：清掉上次跑的痕迹）
  await dataSource.query("DROP TABLE IF EXISTS mig_product");
  await dataSource.query("DROP TABLE IF EXISTS typeorm_migrations");

  // ===== 运行所有未执行的迁移 =====
  console.log("▶️  执行迁移 runMigrations()：");
  const executed = await dataSource.runMigrations();
  console.log("✅ 本次执行的迁移：", executed.map((m) => m.name));

  // 验证表结构（两次迁移后应有 id/name/price/stock）
  const cols = await dataSource.query("DESCRIBE mig_product");
  console.log("📋 迁移后列：", cols.map((c: any) => c.Field));

  // 查看迁移记录表
  const records = await dataSource.query("SELECT name FROM typeorm_migrations ORDER BY id");
  console.log("🗂️  已记录的迁移：", records.map((r: any) => r.name));

  // ===== 回滚最后一个迁移（撤销 stock 列）=====
  console.log("◀️  回滚一步 undoLastMigration()：");
  await dataSource.undoLastMigration();
  const colsAfter = await dataSource.query("DESCRIBE mig_product");
  console.log("📋 回滚后列：", colsAfter.map((c: any) => c.Field));

  await dataSource.destroy();
}

main().catch((err) => {
  console.error("❌ 出错了：", err);
  process.exit(1);
});
