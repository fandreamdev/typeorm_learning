/**
 * ============================================================
 * 高级 02：事务（Transaction）—— 保证一组操作要么全成功要么全失败
 * ============================================================
 *
 * 核心概念：经典场景是“转账”，A 扣款与 B 加款必须原子完成。
 *  TypeORM 提供三种事务写法：
 *   1) dataSource.transaction(cb)：最常用，自动 begin/commit/rollback。
 *   2) QueryRunner：手动控制，适合需要细粒度控制的复杂场景。
 *   3) @Transaction 装饰器（此处用前两种演示，更通用）。
 *
 * 运行：npx ts-node src/03-advanced/02-transaction.ts
 */

import 'reflect-metadata'
import { Entity, PrimaryGeneratedColumn, Column, DataSource } from 'typeorm'
import { dbConfig } from '../shared/db-config'

@Entity('tx_account')
export class Account {
  @PrimaryGeneratedColumn()
  id!: number

  @Column()
  owner!: string

  @Column({ type: 'int' })
  balance!: number
}

const dataSource = new DataSource({
  ...dbConfig,
  synchronize: true,
  logging: true,
  entities: [Account],
})

async function main() {
  await dataSource.initialize()
  const repo = dataSource.getRepository(Account)
  await repo.deleteAll()

  const alice = await repo.save({ owner: 'Alice', balance: 1000 })
  const bob = await repo.save({ owner: 'Bob', balance: 1000 })
  console.log('💰 初始：Alice=1000, Bob=1000')

  // ===== 写法一：dataSource.transaction —— 成功转账 =====
  // 回调里的 manager 是“事务专用”的 EntityManager，所有操作都在同一事务内。
  await dataSource.transaction(async (manager) => {
    await manager.decrement(Account, { id: alice.id }, 'balance', 200) // Alice -200
    await manager.increment(Account, { id: bob.id }, 'balance', 200) // Bob +200
  })
  console.log(
    '✅ 转账200成功后：',
    (await repo.find({ order: { owner: 'ASC' } })).map((a) => `${a.owner}:${a.balance}`),
  )

  // ===== 写法一：失败回滚 —— 中途抛错，整笔事务撤销 =====
  try {
    await dataSource.transaction(async (manager) => {
      await manager.decrement(Account, { id: alice.id }, 'balance', 500) // 先扣 Alice 500
      throw new Error('模拟转账中途失败（比如风控拦截）') // 抛错触发回滚
    })
  } catch (e) {
    console.log('⚠️  捕获到事务错误：', (e as Error).message)
  }
  const afterRollback = await repo.findOneBy({ id: alice.id })
  console.log('↩️  回滚后 Alice 余额应仍为 800：', afterRollback?.balance)

  // ===== 写法二：QueryRunner —— 手动控制 begin/commit/rollback =====
  const queryRunner = dataSource.createQueryRunner()
  await queryRunner.connect() // 建立专用连接
  await queryRunner.startTransaction() // 开启事务
  try {
    await queryRunner.manager.increment(Account, { id: bob.id }, 'balance', 50)
    await queryRunner.manager.decrement(Account, { id: alice.id }, 'balance', 50)
    await queryRunner.commitTransaction() // 提交
    console.log('✅ QueryRunner 事务提交成功')
  } catch (e) {
    await queryRunner.rollbackTransaction() // 出错回滚
    console.log('↩️  QueryRunner 事务已回滚')
  } finally {
    await queryRunner.release() // 必须释放连接，否则连接池泄漏
  }

  console.log(
    '💰 最终：',
    (await repo.find({ order: { owner: 'ASC' } })).map((a) => `${a.owner}:${a.balance}`),
  )

  await dataSource.destroy()
}

main().catch((err) => {
  console.error('❌ 出错了：', err)
  process.exit(1)
})
