/**
 * ============================================================
 * 入门 02：实体（Entity）与列（Column）—— 把类映射成表
 * ============================================================
 *
 * 核心概念：
 *  - @Entity()  把一个类标记为数据库表
 *  - @PrimaryGeneratedColumn()  自增主键
 *  - @Column()  普通列，类型可由 TS 类型自动推断，也可显式指定
 *  - 列的常见选项：type / length / nullable / default / unique / comment 等
 *
 * 运行：npx ts-node src/01-basics/02-entity-and-columns.ts
 */

import "reflect-metadata";
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  DataSource,
} from "typeorm";
import { dbConfig } from "../shared/db-config";

/**
 * @Entity() 默认用类名的下划线/原样作为表名，
 * 也可以传参指定表名：@Entity("users")
 */
@Entity("demo_user")
export class DemoUser {
  // 自增主键。等价于 INT AUTO_INCREMENT PRIMARY KEY
  @PrimaryGeneratedColumn()
  id!: number;

  // 最简单的列：类型由 TS 的 string 推断为 varchar(255)
  @Column()
  name!: string;

  // 显式指定类型与长度
  @Column({ type: "varchar", length: 100, comment: "邮箱地址" })
  email!: string;

  // unique: 唯一约束；nullable: 是否允许 NULL
  @Column({ type: "varchar", length: 20, unique: true, nullable: true })
  phone?: string;

  // 整数列，带默认值
  @Column({ type: "int", default: 0, comment: "积分" })
  points!: number;

  // 布尔列（MySQL 中实际为 tinyint(1)）
  @Column({ type: "boolean", default: true })
  isActive!: boolean;

  // 高精度小数：decimal(10,2) 适合存金额，避免浮点误差
  @Column({ type: "decimal", precision: 10, scale: 2, default: 0 })
  balance!: string; // decimal 在 JS 中以字符串返回，避免精度丢失

  // 枚举列
  @Column({ type: "enum", enum: ["admin", "user", "guest"], default: "user" })
  role!: "admin" | "user" | "guest";

  // text 适合长文本
  @Column({ type: "text", nullable: true })
  bio?: string;

  // JSON 列（MySQL 5.7+ 原生支持），存对象/数组
  @Column({ type: "json", nullable: true })
  meta?: Record<string, any>;

  // @CreateDateColumn 在插入时自动写入当前时间
  @CreateDateColumn()
  createdAt!: Date;

  // @UpdateDateColumn 在每次 save 时自动更新为当前时间
  @UpdateDateColumn()
  updatedAt!: Date;
}

const dataSource = new DataSource({
  ...dbConfig,
  synchronize: true, // 会根据上面的实体自动建表
  logging: true,
  entities: [DemoUser],
});

async function main() {
  await dataSource.initialize();
  console.log("✅ 已根据 DemoUser 实体同步出 demo_user 表");

  // 查询 MySQL 的表结构，直观看到列映射结果
  const columns = await dataSource.query("DESCRIBE demo_user");
  console.log("📋 demo_user 表结构：");
  console.table(
    columns.map((c: any) => ({
      字段: c.Field,
      类型: c.Type,
      可空: c.Null,
      键: c.Key,
      默认值: c.Default,
    }))
  );

  await dataSource.destroy();
}

main().catch((err) => {
  console.error("❌ 出错了：", err);
  process.exit(1);
});
