/**
 * ============================================================
 * 入门 03：Repository 与基础 CRUD —— 增删改查
 * ============================================================
 *
 * 核心概念：
 *  - Repository 是操作某个实体的“仓库”，提供 save/find/update/delete 等方法。
 *  - 通过 dataSource.getRepository(Entity) 获取。
 *  - 这是日常最常用的数据访问方式。
 *
 * 运行：npx ts-node src/01-basics/03-repository-crud.ts
 */

import "reflect-metadata";
import { Entity, PrimaryGeneratedColumn, Column, DataSource } from "typeorm";
import { dbConfig } from "../shared/db-config";

@Entity("crud_product")
export class Product {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column()
  name!: string;

  @Column({ type: "decimal", precision: 10, scale: 2 })
  price!: string;

  @Column({ type: "int", default: 0 })
  stock!: number;
}

const dataSource = new DataSource({
  ...dbConfig,
  synchronize: true,
  logging: false, // 这个案例关掉 SQL 日志，让输出更清爽
  entities: [Product],
});

async function main() {
  await dataSource.initialize();
  const repo = dataSource.getRepository(Product);

  // 先清空表，保证每次运行结果一致
  await repo.clear();

  // ===== CREATE 创建 =====
  // create() 只是“在内存里造一个实体对象”，不会写库
  const p1 = repo.create({ name: "机械键盘", price: "299.00", stock: 50 });
  // save() 才会真正 INSERT，并回填自增 id
  await repo.save(p1);
  console.log("✅ 新增单条，回填 id =", p1.id);

  // save() 也支持一次保存多条
  await repo.save([
    repo.create({ name: "鼠标", price: "99.50", stock: 200 }),
    repo.create({ name: "显示器", price: "1299.00", stock: 30 }),
  ]);
  console.log("✅ 批量新增 2 条");

  // ===== READ 查询 =====
  const all = await repo.find(); // 查全部
  console.log("📦 全部商品数量：", all.length);

  const one = await repo.findOneBy({ id: p1.id }); // 按条件查一条
  console.log("🔍 按 id 查询：", one?.name);

  const cheap = await repo.findBy({ name: "鼠标" }); // 按条件查多条
  console.log("🔍 按 name 查询命中：", cheap.length);

  const count = await repo.count(); // 统计总数
  console.log("🔢 总数：", count);

  // ===== UPDATE 更新 =====
  // 方式一：update(条件, 部分字段) —— 直接生成 UPDATE 语句，不读取实体
  await repo.update({ id: p1.id }, { stock: 45 });
  console.log("✏️  update() 已把键盘库存改为 45");

  // 方式二：先查出实体，改属性，再 save —— 会触发实体钩子/订阅者
  const editing = await repo.findOneBy({ id: p1.id });
  if (editing) {
    editing.price = "279.00";
    await repo.save(editing); // 因为带主键，save 自动变成 UPDATE
    console.log("✏️  save() 已把键盘价格改为 279.00");
  }

  // ===== DELETE 删除 =====
  const mouse = await repo.findOneBy({ name: "鼠标" });
  if (mouse) {
    await repo.remove(mouse); // remove(实体)：先查出对象再删
    console.log("🗑️  remove() 已删除鼠标");
  }
  await repo.delete({ name: "显示器" }); // delete(条件)：直接按条件删，不需先查
  console.log("🗑️  delete() 已删除显示器");

  console.log("📦 最终剩余：", (await repo.find()).map((p) => p.name));

  await dataSource.destroy();
}

main().catch((err) => {
  console.error("❌ 出错了：", err);
  process.exit(1);
});
