/**
 * ============================================================
 * 高级 07：自定义 Repository —— 封装业务专属查询
 * ============================================================
 *
 * 核心概念：
 *  - TypeORM 0.3+/1.x 推荐用 dataSource.getRepository(Entity).extend({...})
 *    来扩展仓库，添加业务方法，而不再用旧的 @EntityRepository 装饰器。
 *  - 把领域查询（如 findActiveUsers）收敛到一个地方，让业务代码更清晰。
 *
 * 运行：npx ts-node src/03-advanced/07-custom-repository.ts
 */

import "reflect-metadata";
import { Entity, PrimaryGeneratedColumn, Column, DataSource, Repository } from "typeorm";
import { dbConfig } from "../shared/db-config";

@Entity("cr_user")
export class CrUser {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column()
  name!: string;

  @Column({ default: true })
  isActive!: boolean;

  @Column({ type: "int", default: 0 })
  loginCount!: number;
}

const dataSource = new DataSource({
  ...dbConfig,
  synchronize: true,
  logging: false,
  entities: [CrUser],
});

async function main() {
  await dataSource.initialize();

  // ===== 用 extend 扩展出带业务方法的自定义仓库 =====
  // 注意：扩展方法里 this 就是 Repository<CrUser>，可直接用 this.find / this.createQueryBuilder
  const userRepo = dataSource.getRepository(CrUser).extend({
    // 业务方法 1：只查活跃用户
    findActive(this: Repository<CrUser>) {
      return this.findBy({ isActive: true });
    },

    // 业务方法 2：按登录次数找活跃度最高的前 N 个
    findMostActive(this: Repository<CrUser>, limit: number) {
      return this.createQueryBuilder("u")
        .where("u.isActive = :active", { active: true })
        .orderBy("u.loginCount", "DESC")
        .take(limit)
        .getMany();
    },

    // 业务方法 3：记录一次登录（登录次数 +1）
    async recordLogin(this: Repository<CrUser>, id: number) {
      await this.increment({ id }, "loginCount", 1);
    },
  });

  await userRepo.deleteAll();
  await userRepo.save([
    { name: "Alice", isActive: true, loginCount: 30 },
    { name: "Bob", isActive: true, loginCount: 80 },
    { name: "Carol", isActive: false, loginCount: 5 },
    { name: "Dave", isActive: true, loginCount: 50 },
  ]);

  // 调用自定义业务方法
  console.log("👥 活跃用户：", (await userRepo.findActive()).map((u) => u.name));
  console.log(
    "🏆 活跃度 Top2：",
    (await userRepo.findMostActive(2)).map((u) => `${u.name}(${u.loginCount})`)
  );

  // 内置方法依旧可用
  const alice = await userRepo.findOneByOrFail({ name: "Alice" });
  await userRepo.recordLogin(alice.id);
  console.log(
    "🔑 Alice 登录后次数：",
    (await userRepo.findOneBy({ id: alice.id }))?.loginCount
  );

  await dataSource.destroy();
}

main().catch((err) => {
  console.error("❌ 出错了：", err);
  process.exit(1);
});
