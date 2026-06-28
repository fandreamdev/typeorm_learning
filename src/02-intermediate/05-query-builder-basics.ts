/**
 * ============================================================
 * 中级 05：QueryBuilder 基础 —— 链式构建 SQL
 * ============================================================
 *
 * 核心概念：
 *  - 当 find 选项表达不了复杂查询时，用 QueryBuilder 手写 SQL 的各个片段。
 *  - 链式 API：select / where / andWhere / orderBy / limit / offset ...
 *  - 永远用参数占位符（:name）防止 SQL 注入，不要字符串拼接。
 *  - getMany / getOne / getRawMany / getRawOne 决定返回实体还是原始行。
 *
 * 运行：npx ts-node src/02-intermediate/05-query-builder-basics.ts
 */

import 'reflect-metadata'
import { Entity, PrimaryGeneratedColumn, Column, DataSource } from 'typeorm'
import { dbConfig } from '../shared/db-config'
import { User } from './02-relation-one-to-one'

@Entity('qb_order')
export class Order {
  @PrimaryGeneratedColumn()
  id!: number

  @Column()
  customer!: string

  @Column()
  product!: string

  @Column({ type: 'int' })
  amount!: number

  @Column()
  status!: string // pending / paid / shipped
}

const dataSource = new DataSource({
  ...dbConfig,
  synchronize: true,
  logging: true, // 打开日志，方便对照生成的 SQL
  entities: [Order],
})

async function main() {
  await dataSource.initialize()
  const repo = dataSource.getRepository(Order)
  await repo.clear()

  await repo.save([
    { customer: '张三', product: '手机', amount: 3000, status: 'paid' },
    { customer: '张三', product: '耳机', amount: 300, status: 'pending' },
    { customer: '李四', product: '电脑', amount: 8000, status: 'paid' },
    { customer: '李四', product: '鼠标', amount: 100, status: 'shipped' },
    { customer: '王五', product: '键盘', amount: 500, status: 'paid' },
  ])

  // ===== 基础：别名 "o" 代表 Order 表 =====
  const qb = repo.createQueryBuilder('o')

  // ===== where + 参数占位符 =====
  const paid = await qb
    .where('o.status = :status', { status: 'paid' }) // :status 是占位符
    .orderBy('o.amount', 'DESC')
    .getMany()
  console.log(
    '① 已支付订单（金额降序）：',
    paid.map((o) => `${o.product}:${o.amount}`),
  )

  // 注意：QueryBuilder 是有状态的，重复使用同一个实例会叠加条件。
  // 推荐每次查询都重新 createQueryBuilder。

  // ===== andWhere / 多条件 =====
  const r2 = await repo
    .createQueryBuilder('o')
    .where('o.customer = :name', { name: '李四' })
    .andWhere('o.amount > :min', { min: 1000 })
    .getMany()
  console.log(
    '② 李四金额>1000：',
    r2.map((o) => o.product),
  )

  // ===== getOne 取一条 =====
  const one = await repo.createQueryBuilder('o').where('o.product = :p', { p: '电脑' }).getOne()
  console.log('③ getOne 电脑订单客户：', one?.customer)

  // ===== 聚合 + 分组，用 getRawMany 取原始结果 =====
  // 聚合结果不是实体字段，必须用 getRawMany / getRawOne。
  const stats = await repo
    .createQueryBuilder('o')
    .select('o.customer', 'customer') // 选客户名
    .addSelect('SUM(o.amount)', 'total') // 累计金额
    .addSelect('COUNT(*)', 'cnt') // 订单数
    .groupBy('o.customer')
    .having('SUM(o.amount) > :t', { t: 500 }) // 只保留累计 > 500 的客户
    .orderBy('total', 'DESC')
    .getRawMany()
  console.log('④ 按客户汇总（累计>500）：', stats)

  // ===== 分页：skip/take（面向实体）或 offset/limit（面向原始行）=====
  const page = await repo
    .createQueryBuilder('o')
    .orderBy('o.id', 'ASC')
    .skip(2) // 跳过前 2 条
    .take(2) // 取 2 条
    .getMany()
  console.log(
    '⑤ 第 2 页（每页2条）：',
    page.map((o) => o.product),
  )

  // ===== getCount 统计 =====
  const cnt = await repo.createQueryBuilder('o').where('o.status = :s', { s: 'paid' }).getCount()
  console.log('⑥ 已支付订单数：', cnt)

  repo.createQueryBuilder().insert().values([]).execute()

  await dataSource.destroy()
}

main().catch((err) => {
  console.error('❌ 出错了：', err)
  process.exit(1)
})
