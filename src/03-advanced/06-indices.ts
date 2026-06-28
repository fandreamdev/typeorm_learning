/**
 * ============================================================
 * 高级 06：索引（Index）与唯一约束
 * ============================================================
 *
 * 核心概念：
 *  - @Index() 在列或实体上声明索引，加速查询。
 *  - 复合索引：@Index(["colA", "colB"]) 放在类上。
 *  - 唯一索引：@Index({ unique: true }) 或 @Column({ unique: true })。
 *  - 索引提升查询速度，但会增加写入成本与存储，按需添加。
 *
 * 运行：npx ts-node src/03-advanced/06-indices.ts
 */

import "reflect-metadata";
import { Entity, PrimaryGeneratedColumn, Column, Index, DataSource } from "typeorm";
import { dbConfig } from "../shared/db-config";

// 复合索引放在类上：加速“按 country + city 联合查询”
@Index("idx_country_city", ["country", "city"])
// 唯一复合索引：同一公司下员工工号不能重复
@Index("uq_company_empno", ["company", "empNo"], { unique: true })
@Entity("idx_person")
export class Person {
  @PrimaryGeneratedColumn()
  id!: number;

  // 列级单列索引
  @Index("idx_name")
  @Column()
  name!: string;

  // 列级唯一索引（等价于 unique 约束）
  @Index({ unique: true })
  @Column()
  idCard!: string;

  @Column()
  country!: string;

  @Column()
  city!: string;

  @Column()
  company!: string;

  @Column({ type: "int" })
  empNo!: number;
}

const dataSource = new DataSource({
  ...dbConfig,
  synchronize: true,
  logging: false,
  entities: [Person],
});

async function main() {
  await dataSource.initialize();
  const repo = dataSource.getRepository(Person);
  await repo.deleteAll();

  await repo.save([
    { name: "张三", idCard: "1001", country: "中国", city: "北京", company: "A公司", empNo: 1 },
    { name: "李四", idCard: "1002", country: "中国", city: "上海", company: "A公司", empNo: 2 },
  ]);
  console.log("✅ 已插入测试数据");

  // 查看 MySQL 实际创建的索引
  const indexes = await dataSource.query("SHOW INDEX FROM idx_person");
  const grouped: Record<string, string[]> = {};
  for (const i of indexes) {
    (grouped[i.Key_name] ||= []).push(i.Column_name);
  }
  console.log("📑 表上的索引：");
  for (const [name, cols] of Object.entries(grouped)) {
    console.log(`   - ${name}: [${cols.join(", ")}]`);
  }

  // 验证唯一约束生效：插入重复 idCard 会报错
  try {
    await repo.save({
      name: "假冒张三",
      idCard: "1001", // 与已有重复
      country: "中国",
      city: "广州",
      company: "B公司",
      empNo: 9,
    });
  } catch (e) {
    console.log("🛡️  唯一索引拦截了重复 idCard：", (e as Error).message.split("\n")[0]);
  }

  // 用 EXPLAIN 看复合索引是否被命中
  const explain = await dataSource.query(
    "EXPLAIN SELECT * FROM idx_person WHERE country = '中国' AND city = '北京'"
  );
  console.log("🔎 复合查询命中的索引：", explain[0].key ?? "(未命中)");

  await dataSource.destroy();
}

main().catch((err) => {
  console.error("❌ 出错了：", err);
  process.exit(1);
});
