/**
 * ============================================================
 * 高级 12：无外键 / 无关系装饰器时如何 JOIN 两个实体
 * ============================================================
 *
 * 背景：
 *  - 常规 join 写法 `.leftJoinAndSelect('a.posts', 'p')` 里的 'a.posts'
 *    是【关系属性路径】，它依赖实体上声明过 @OneToMany / @ManyToOne，
 *    TypeORM 才知道外键怎么连、ON 条件自动生成。
 *  - 但现实中两张表常常【没有外键、也没有关系装饰器】，只靠某个业务字段
 *    （如 city 名称、code 编码）逻辑关联。这时不能用属性路径，必须显式写
 *    join 目标 + ON 连接条件。
 *
 * 本例：User 仅有一个 city 字符串字段，与独立的 City 表靠 cityName 关联，
 *       但【没有任何外键 / 关系装饰器】。演示三种 join 方式。
 *
 * 运行：npx ts-node src/03-advanced/12-join-without-relation.ts
 */

import "reflect-metadata";
import { Entity, PrimaryGeneratedColumn, Column, DataSource } from "typeorm";
import { dbConfig } from "../shared/db-config";

@Entity("nf_user")
export class NfUser {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column()
  name!: string;

  // 注意：这里只是个普通字符串字段，没有 @ManyToOne，DB 里也没有外键
  @Column()
  city!: string;
}

@Entity("nf_city")
export class NfCity {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column()
  cityName!: string;

  @Column()
  country!: string;

  @Column({ type: "int" })
  population!: number;
}

const dataSource = new DataSource({
  ...dbConfig,
  synchronize: true,
  logging: false,
  entities: [NfUser, NfCity],
});

async function main() {
  await dataSource.initialize();
  const userRepo = dataSource.getRepository(NfUser);
  const cityRepo = dataSource.getRepository(NfCity);

  await userRepo.deleteAll();
  await cityRepo.deleteAll();

  await cityRepo.save([
    { cityName: "北京", country: "中国", population: 2189 },
    { cityName: "上海", country: "中国", population: 2487 },
    { cityName: "深圳", country: "中国", population: 1756 },
  ]);
  await userRepo.save([
    { name: "Alice", city: "北京" },
    { name: "Bob", city: "上海" },
    { name: "Carol", city: "火星" }, // 故意写一个匹配不到的，验证 LEFT JOIN 行为
  ]);

  // ====================================================================
  // 方式 A：leftJoin(目标实体, 别名, ON条件) + getRawMany
  // ====================================================================
  // 因为两表无关系，数据无法自动填进实体的某个属性，
  // 所以这里取“原始行”（getRawMany），自己 select 需要的列。
  const rawRows = await userRepo
    .createQueryBuilder("u")
    .leftJoin(NfCity, "c", "c.cityName = u.city") // 关键：第3参手写 ON 条件
    .select("u.name", "name")
    .addSelect("c.country", "country")
    .addSelect("c.population", "population")
    .getRawMany();
  console.log("A) leftJoin + getRawMany（原始行）：");
  console.table(rawRows);
  // Carol 的 city='火星' 匹配不到，country/population 为 null（左连接保留左表行）

  // ====================================================================
  // 方式 B：leftJoinAndMapOne / leftJoinAndMapMany —— 映射到自定义属性
  // ====================================================================
  // 想让结果仍是 NfUser 实体，并把匹配到的城市挂到一个“实体上没声明”的属性上。
  // 一对一关系用 MapOne，一对多用 MapMany。
  const mapped = await userRepo
    .createQueryBuilder("u")
    .leftJoinAndMapOne(
      "u.cityInfo", // 映射目标属性（实体里并没有这个字段，运行时动态挂上）
      NfCity, // join 的实体
      "c", // 别名
      "c.cityName = u.city" // ON 条件
    )
    .getMany();
  console.log("\nB) leftJoinAndMapOne（映射到 u.cityInfo）：");
  mapped.forEach((u: any) =>
    console.log(
      `   ${u.name} @ ${u.city} -> ${u.cityInfo ? `${u.cityInfo.country}/${u.cityInfo.population}万` : "(无匹配城市)"}`
    )
  );

  // ====================================================================
  // 方式 C：用“物理表名字符串”join —— 连目标实体类都不引入
  // ====================================================================
  // 当你不方便 import 目标实体（或要 join 一张没有实体的表）时，直接写表名。
  const byTableName = await userRepo
    .createQueryBuilder("u")
    .leftJoin("nf_city", "c", "c.cityName = u.city") // 第1参是物理表名字符串
    .select("u.name", "name")
    .addSelect("c.country", "country")
    .where("c.population > :p", { p: 2000 }) // ON 之外也能加 WHERE 过滤
    .getRawMany();
  console.log("\nC) 表名字符串 join + WHERE 过滤（人口>2000万）：");
  console.table(byTableName);

  // ====================================================================
  // 方式 D：带参数的多条件 ON
  // ====================================================================
  // ON 里同样支持占位符参数，可写复合连接条件。
  const multiCond = await userRepo
    .createQueryBuilder("u")
    .leftJoin(NfCity, "c", "c.cityName = u.city AND c.country = :country", { country: "中国" })
    .select("u.name", "name")
    .addSelect("c.cityName", "city")
    .getRawMany();
  console.log("\nD) 多条件 ON（cityName 相等且 country=中国）：");
  console.table(multiCond);

  await dataSource.destroy();
}

main().catch((err) => {
  console.error("❌ 出错了：", err);
  process.exit(1);
});
