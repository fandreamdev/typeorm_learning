/**
 * ============================================================
 * 高级 05：实体继承 —— 复用公共字段
 * ============================================================
 *
 * 核心概念，TypeORM 支持三种继承：
 *  1) 抽象基类继承：把公共列放进抽象类（不建表），子类继承后各自建表。最常用。
 *  2) 单表继承（@TableInheritance）：父子共用一张表，用一个鉴别列区分类型。
 *  本文件演示 1)（抽象基类）与 2)（单表继承）。
 *
 * 运行：npx ts-node src/03-advanced/05-entity-inheritance.ts
 */

import "reflect-metadata";
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  TableInheritance,
  ChildEntity,
  DataSource,
} from "typeorm";
import { dbConfig } from "../shared/db-config";

// ===== 方式一：抽象基类（没有 @Entity，不会建表，仅提供公共列）=====
abstract class BaseModel {
  @PrimaryGeneratedColumn()
  id!: number;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}

@Entity("inh_product")
export class InhProduct extends BaseModel {
  // 自动拥有 id / createdAt / updatedAt
  @Column()
  name!: string;

  @Column({ type: "int" })
  price!: number;
}

@Entity("inh_customer")
export class InhCustomer extends BaseModel {
  @Column()
  name!: string;

  @Column()
  email!: string;
}

// ===== 方式二：单表继承（父子共用一张表 inh_content）=====
@Entity("inh_content")
@TableInheritance({ column: { type: "varchar", name: "type" } }) // 鉴别列 type
export class Content {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column()
  title!: string;
}

@ChildEntity("photo") // type='photo' 的行
export class Photo extends Content {
  @Column()
  size!: number;
}

@ChildEntity("video") // type='video' 的行
export class Video extends Content {
  @Column()
  duration!: number;
}

const dataSource = new DataSource({
  ...dbConfig,
  synchronize: true,
  logging: false,
  entities: [InhProduct, InhCustomer, Content, Photo, Video],
});

async function main() {
  await dataSource.initialize();

  // ===== 抽象基类：两张独立表，都自带 id/createdAt/updatedAt =====
  const productRepo = dataSource.getRepository(InhProduct);
  const customerRepo = dataSource.getRepository(InhCustomer);
  await productRepo.deleteAll();
  await customerRepo.deleteAll();

  const prod = await productRepo.save({ name: "茶杯", price: 39 });
  const cust = await customerRepo.save({ name: "张三", email: "z@x.com" });
  console.log("✅ 抽象基类：产品继承了时间戳 createdAt =", !!prod.createdAt);
  console.log("✅ 抽象基类：客户也继承了时间戳 createdAt =", !!cust.createdAt);

  // ===== 单表继承：Photo 和 Video 存在同一张表，靠 type 区分 =====
  const photoRepo = dataSource.getRepository(Photo);
  const videoRepo = dataSource.getRepository(Video);
  const contentRepo = dataSource.getRepository(Content);
  await contentRepo.deleteAll();

  await photoRepo.save({ title: "风景照", size: 2048 });
  await videoRepo.save({ title: "教学视频", duration: 600 });

  // 用具体子类查，只会拿到对应 type 的行
  console.log("📷 所有照片：", (await photoRepo.find()).map((p) => `${p.title}(${p.size}KB)`));
  console.log("🎬 所有视频：", (await videoRepo.find()).map((v) => `${v.title}(${v.duration}s)`));

  // 用父类查，拿到全部，并且每行被实例化为正确的子类
  const allContent = await contentRepo.find();
  console.log(
    "📦 父类查询全部内容（自动多态）：",
    allContent.map((c) => `${c.title}=${c.constructor.name}`)
  );

  await dataSource.destroy();
}

main().catch((err) => {
  console.error("❌ 出错了：", err);
  process.exit(1);
});
