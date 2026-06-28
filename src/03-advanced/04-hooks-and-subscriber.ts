/**
 * ============================================================
 * 高级 04：生命周期钩子（Entity Listeners）与订阅者（Subscriber）
 * ============================================================
 *
 * 核心概念：
 *  - 实体内钩子：@BeforeInsert / @AfterInsert / @BeforeUpdate / @AfterLoad ...
 *    在实体被保存/加载的特定时刻自动执行（适合做字段计算、规范化）。
 *  - EntitySubscriber：把这些钩子集中在一个独立类里，可监听全局或指定实体的事件
 *    （适合审计日志、统一处理）。
 *
 * 运行：npx ts-node src/03-advanced/04-hooks-and-subscriber.ts
 */

import 'reflect-metadata'
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  BeforeInsert,
  BeforeUpdate,
  AfterLoad,
  DataSource,
  EventSubscriber,
  EntitySubscriberInterface,
  InsertEvent,
} from 'typeorm'
import { dbConfig } from '../shared/db-config'

@Entity('hk_user')
export class HookUser {
  @PrimaryGeneratedColumn()
  id!: number

  @Column()
  firstName!: string

  @Column()
  lastName!: string

  @Column({ nullable: true })
  fullName?: string // 由钩子自动拼接

  @Column()
  email!: string

  // 非持久化字段：仅在内存中存在，用 @AfterLoad 计算
  greeting?: string

  // ===== 实体内钩子 =====
  // 插入前：自动拼接全名 + 邮箱转小写
  @BeforeInsert()
  beforeInsert() {
    this.fullName = `${this.firstName} ${this.lastName}`
    this.email = this.email.toLowerCase()
    console.log('  🪝 [BeforeInsert] 已拼接 fullName 并规范化 email')
  }

  // 更新前：同步刷新全名
  @BeforeUpdate()
  beforeUpdate() {
    this.fullName = `${this.firstName} ${this.lastName}`
    console.log('  🪝 [BeforeUpdate] 已刷新 fullName')
  }

  // 从数据库加载后：填充非持久化的问候语
  @AfterLoad()
  afterLoad() {
    this.greeting = `Hello, ${this.fullName}!`
  }
}

// ===== 全局订阅者：集中监听事件（这里监听 HookUser 的插入）=====
@EventSubscriber()
export class UserSubscriber implements EntitySubscriberInterface<HookUser> {
  // 指明只监听 HookUser；去掉这个方法则监听所有实体
  listenTo() {
    return HookUser
  }

  // 插入后触发：常用于写审计日志、发消息队列等
  afterInsert(event: InsertEvent<HookUser>) {
    console.log(`  📢 [Subscriber] 新用户已入库：id=${event.entity.id}, ${event.entity.fullName}`)
  }
}

const dataSource = new DataSource({
  ...dbConfig,
  synchronize: true,
  logging: true,
  entities: [HookUser],
  subscribers: [UserSubscriber], // 注册订阅者
})

async function main() {
  await dataSource.initialize()
  const repo = dataSource.getRepository(HookUser)
  await repo.deleteAll()

  // ===== 插入：触发 BeforeInsert + Subscriber.afterInsert =====
  console.log('➡️  保存新用户：')
  const user = await repo.save(
    repo.create({ firstName: 'San', lastName: 'Zhang', email: 'ZHANG@EXAMPLE.COM' }),
  )
  console.log('✅ 保存结果 fullName =', user.fullName, '| email =', user.email)

  // ===== 重新加载：触发 AfterLoad =====
  const loaded = await repo.findOneBy({ id: user.id })
  console.log('📥 加载后 greeting =', loaded?.greeting)

  // ===== 更新：触发 BeforeUpdate =====
  console.log('➡️  更新用户姓氏：')
  if (loaded) {
    loaded.lastName = 'Li'
    await repo.save(loaded)
    console.log('✅ 更新后 fullName =', loaded.fullName)
  }

  await dataSource.destroy()
}

main().catch((err) => {
  console.error('❌ 出错了：', err)
  process.exit(1)
})
