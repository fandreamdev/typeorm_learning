/**
 * ============================================================
 * 中级 02：一对一关系（OneToOne）
 * ============================================================
 *
 * 核心概念：
 *  - @OneToOne 描述两个实体之间一对一的关系。
 *  - @JoinColumn 决定外键放在哪一侧（拥有方/owner）。本例外键放在 Profile。
 *  - cascade: true 允许保存主实体时级联保存关联实体。
 *  - relations 选项 / eager 用于加载关联数据。
 *
 * 场景：用户 User 与 用户档案 Profile 一一对应。
 *
 * 运行：npx ts-node src/02-intermediate/02-relation-one-to-one.ts
 */

import 'reflect-metadata'
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  OneToOne,
  JoinColumn,
  DataSource,
  Relation,
} from 'typeorm'
import { dbConfig } from '../shared/db-config'

@Entity('oo_profile')
export class Profile {
  @PrimaryGeneratedColumn()
  id!: number

  @Column()
  gender!: string

  @Column()
  city!: string

  // 反向关系：从 Profile 也能找回 User（可选，不持有外键）
  // 用 Relation<User> 包装类型：当两个实体相互引用时，可避免
  // “Cannot access 'User' before initialization” 的循环引用/TDZ 报错。
  @OneToOne(() => User, (user) => user.profile)
  user!: Relation<User>
}

@Entity('oo_user')
export class User {
  @PrimaryGeneratedColumn()
  id!: number

  @Column()
  username!: string

  /**
   * 拥有方（持有外键的一侧）：
   *  - 第一个参数：关联的目标实体
   *  - 第二个参数：反向属性（指明 Profile.user 指回来）
   *  - cascade: 保存 User 时自动保存其 profile
   */
  @OneToOne(() => Profile, (profile) => profile.user, { cascade: true })
  @JoinColumn() // 外键 profileId 落在 oo_user 表
  profile!: Profile
}

const dataSource = new DataSource({
  ...dbConfig,
  synchronize: true,
  logging: true,
  entities: [User, Profile],
})

async function main() {
  await dataSource.initialize()
  const userRepo = dataSource.getRepository(User)
  const profileRepo = dataSource.getRepository(Profile)

  // 清空（先清子再清父，避免外键约束报错）
  // deleteAll() 是 1.x 提供的“清空全表”方法（delete({}) 空条件会被禁止）
  await userRepo.deleteAll()
  await profileRepo.deleteAll()

  // ===== 级联保存：只 save User，profile 自动一起入库 =====
  const user = userRepo.create({
    username: 'alice',
    profile: profileRepo.create({ gender: '女', city: '上海' }),
  })
  await userRepo.save(user)
  console.log('✅ 级联保存成功，user.id =', user.id, ' profile.id =', user.profile.id)

  // ===== 查询时通过 relations 加载关联 =====
  const found = await userRepo.findOne({
    where: { id: user.id },
    relations: { profile: true }, // 加载 profile（默认不加载关联）
  })
  console.log('🔍 查询并加载档案：', found?.username, '→', found?.profile.city)

  // ===== 反向查询：从 Profile 找回 User =====
  const profileWithUser = await profileRepo.findOne({
    where: { id: user.profile.id },
    relations: { user: true },
  })
  console.log('🔁 反向查询：档案所属用户 =', profileWithUser?.user.username)

  await dataSource.destroy()
}

main().catch((err) => {
  console.error('❌ 出错了：', err)
  process.exit(1)
})
