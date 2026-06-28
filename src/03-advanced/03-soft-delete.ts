/**
 * ============================================================
 * 高级 03：软删除（Soft Delete）—— 逻辑删除而非物理删除
 * ============================================================
 *
 * 核心概念：
 *  - @DeleteDateColumn() 标记一个“删除时间”列。
 *  - softDelete / softRemove：不真正删除行，而是填上删除时间。
 *  - 之后普通 find 会自动过滤掉被软删除的记录。
 *  - restore / recover：恢复被软删除的记录。
 *  - withDeleted: true 可查出包含已软删除的全部数据。
 *
 * 运行：npx ts-node src/03-advanced/03-soft-delete.ts
 */

import "reflect-metadata";
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  DeleteDateColumn,
  DataSource,
} from "typeorm";
import { dbConfig } from "../shared/db-config";

@Entity("sd_article")
export class Article {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column()
  title!: string;

  // 软删除的关键：删除时这里写入时间戳；未删除时为 NULL
  @DeleteDateColumn()
  deletedAt?: Date;
}

const dataSource = new DataSource({
  ...dbConfig,
  synchronize: true,
  logging: false,
  entities: [Article],
});

async function main() {
  await dataSource.initialize();
  const repo = dataSource.getRepository(Article);
  await repo.deleteAll();

  const a = await repo.save([
    { title: "文章A" },
    { title: "文章B" },
    { title: "文章C" },
  ]);
  console.log("✅ 初始 3 篇文章");

  // ===== 软删除「文章B」 =====
  await repo.softDelete(a[1].id); // 也可用 softRemove(实体)
  console.log("🗑️  已软删除「文章B」（仅写入 deletedAt，行还在）");

  // ===== 普通 find 自动过滤掉软删除的 =====
  const visible = await repo.find();
  console.log("👀 普通查询可见：", visible.map((x) => x.title));

  // ===== withDeleted 查出全部（含已软删除）=====
  const all = await repo.find({ withDeleted: true });
  console.log(
    "🔍 withDeleted 全部：",
    all.map((x) => `${x.title}${x.deletedAt ? "(已删)" : ""}`)
  );

  // ===== 直接看数据库底层：行其实没被物理删除 =====
  const rawCount = await dataSource.query("SELECT COUNT(*) AS c FROM sd_article");
  console.log("🧱 数据库实际行数（含软删）：", rawCount[0].c);

  // ===== 恢复被软删除的「文章B」 =====
  await repo.restore(a[1].id); // restore = 把 deletedAt 置回 NULL
  console.log("♻️  已恢复「文章B」：", (await repo.find()).map((x) => x.title));

  await dataSource.destroy();
}

main().catch((err) => {
  console.error("❌ 出错了：", err);
  process.exit(1);
});
