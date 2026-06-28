/**
 * ============================================================
 * 高级 10：原生 SQL、查询缓存与乐观锁
 * ============================================================
 *
 * 本文件汇总三个实用进阶点：
 *  1) 原生 SQL：dataSource.query() 执行任意 SQL（务必用参数化防注入）。
 *  2) 查询缓存：cache 选项把查询结果缓存一段时间，减轻数据库压力。
 *  3) 乐观锁：@VersionColumn 配合版本号，防止并发更新互相覆盖。
 *
 * 运行：npx ts-node src/03-advanced/10-raw-cache-locking.ts
 */

import "reflect-metadata";
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  VersionColumn,
  DataSource,
  OptimisticLockVersionMismatchError,
} from "typeorm";
import { dbConfig } from "../shared/db-config";

@Entity("rcl_item")
export class StockItem {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column()
  name!: string;

  @Column({ type: "int" })
  stock!: number;

  // 乐观锁版本列：每次更新自动 +1。并发更新时版本不匹配会抛错。
  @VersionColumn()
  version!: number;
}

const dataSource = new DataSource({
  ...dbConfig,
  synchronize: true,
  logging: false,
  entities: [StockItem],
  // 开启查询结果缓存。默认用单独的 query-result-cache 表存缓存。
  cache: {
    type: "database",
    tableName: "query_result_cache",
    duration: 3000, // 默认缓存 3 秒
  },
});

async function main() {
  await dataSource.initialize();
  const repo = dataSource.getRepository(StockItem);
  await repo.deleteAll();

  const item = await repo.save({ name: "限量手办", stock: 100 });
  console.log("✅ 初始库存 100，版本号 =", item.version);

  // ===== 1) 原生 SQL（参数化）=====
  const rows = await dataSource.query(
    "SELECT name, stock FROM rcl_item WHERE stock >= ?", // ? 占位符，防注入
    [50]
  );
  console.log("🧾 原生 SQL 查询：", rows);

  // ===== 2) 查询缓存 =====
  // 第一次查走数据库并写入缓存；缓存期内再查直接读缓存（不打数据库）。
  const cachedQuery = () =>
    repo
      .createQueryBuilder("i")
      .where("i.stock > :s", { s: 0 })
      .cache(true) // 启用缓存（用全局 duration）
      .getMany();
  await cachedQuery();
  console.log("💾 第一次查询已写入缓存");
  await cachedQuery();
  console.log("⚡ 第二次查询命中缓存（未打数据库，缓存期 3 秒）");

  // ===== 3) 乐观锁：模拟两个人同时读到 version=0，先后提交 =====
  const userA = await repo.findOneByOrFail({ id: item.id }); // A 读到 version=0
  const userB = await repo.findOneByOrFail({ id: item.id }); // B 也读到 version=0

  // A 先提交成功，version 变为 1
  userA.stock -= 1;
  await repo.save(userA);
  console.log("👤 A 提交成功，库存=", userA.stock, "版本=", userA.version);

  // B 拿着旧版本(0)提交，应被乐观锁拦截
  try {
    userB.stock -= 5;
    // save 默认不校验版本，这里用 update + 显式版本演示冲突检测
    await dataSource
      .getRepository(StockItem)
      .createQueryBuilder()
      .update(StockItem)
      .set({ stock: userB.stock, version: () => "version + 1" })
      .where("id = :id AND version = :ver", { id: item.id, ver: 0 }) // 要求版本仍是 0
      .execute()
      .then((res) => {
        if (res.affected === 0) {
          throw new OptimisticLockVersionMismatchError("StockItem", 1, 0);
        }
      });
    console.log("👤 B 提交成功");
  } catch (e) {
    console.log("🛡️  乐观锁拦截了 B 的过期更新：版本已变化，需重新读取后再试");
  }

  const finalItem = await repo.findOneByOrFail({ id: item.id });
  console.log("📦 最终库存=", finalItem.stock, "版本=", finalItem.version);

  await dataSource.destroy();
}

main().catch((err) => {
  console.error("❌ 出错了：", err);
  process.exit(1);
});
