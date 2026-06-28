/**
 * ============================================================
 * 入门 01：DataSource —— TypeORM 的连接与入口
 * ============================================================
 *
 * 核心概念：
 *  - DataSource 是 TypeORM 1.x 的核心对象，代表“一个数据库连接配置 + 连接池”。
 *  - 旧版（0.2.x）叫 Connection，1.x 统一用 DataSource。
 *  - 使用流程：new DataSource(options) -> initialize() -> 使用 -> destroy()
 *
 * 运行：npx ts-node src/01-basics/01-datasource-connection.ts
 */

// reflect-metadata 必须在任何实体被加载前导入一次（让装饰器元数据生效）
import "reflect-metadata";
import { DataSource } from "typeorm";
import { dbConfig } from "../shared/db-config";

// 创建一个 DataSource 实例（此时还没有真正连接数据库）
const dataSource = new DataSource({
  ...dbConfig, // 展开共享的连接参数（host/port/user/password/database）

  // synchronize: 启动时根据实体自动创建/修改表结构。
  // 仅适合学习/开发环境，生产环境必须关闭并改用迁移（migration）。
  synchronize: true,

  // logging: true 会把执行的 SQL 打印到控制台，学习阶段非常有用
  logging: true,

  // entities: 实体定义所在位置，可以是类数组，也可以是 glob 路径
  entities: [],
});

async function main() {
  // initialize() 才真正建立连接、初始化连接池、并（若 synchronize=true）同步表结构
  await dataSource.initialize();
  console.log("✅ 数据库连接成功，isInitialized =", dataSource.isInitialized);

  // 通过 query() 执行一条原生 SQL，验证连接确实可用
  const result = await dataSource.query("SELECT VERSION() AS version, NOW() AS now");
  console.log("📦 MySQL 版本与当前时间：", result[0]);

  // dataSource.driver 暴露了底层驱动信息
  console.log("🔌 数据库类型：", dataSource.options.type);

  // 用完务必 destroy() 关闭连接池，否则 Node 进程不会退出
  await dataSource.destroy();
  console.log("👋 连接已关闭");
}

main().catch((err) => {
  console.error("❌ 出错了：", err);
  process.exit(1);
});
