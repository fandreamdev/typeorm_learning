/**
 * ============================================================
 * 中级 01：查询选项（FindOptions）与操作符
 * ============================================================
 *
 * 核心概念：
 *  - find / findOne 接受一个 FindOptions 对象：where / order / select / skip / take 等。
 *  - where 中可用操作符表达复杂条件：
 *    LessThan / MoreThan / Between / Like / In / IsNull / Not / And / Or ...
 *
 * 运行：npx ts-node src/02-intermediate/01-find-options-operators.ts
 */

import 'reflect-metadata'
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  DataSource,
  LessThan,
  MoreThanOrEqual,
  Between,
  Like,
  In,
  IsNull,
  Not,
  And,
} from 'typeorm'
import { dbConfig } from '../shared/db-config'

@Entity('fo_employee')
export class Employee {
  @PrimaryGeneratedColumn()
  id!: number

  @Column()
  name!: string

  @Column()
  department!: string

  @Column({ type: 'int' })
  salary!: number

  @Column({ type: 'int' })
  age!: number

  @Column({ type: 'varchar', nullable: true })
  manager?: string | null
}

const dataSource = new DataSource({
  ...dbConfig,
  synchronize: true,
  logging: false,
  entities: [Employee],
})

async function main() {
  await dataSource.initialize()
  const repo = dataSource.getRepository(Employee)
  await repo.clear()

  // 准备测试数据
  await repo.save([
    { name: '张三', department: '研发', salary: 15000, age: 28, manager: '李经理' },
    { name: '李四', department: '研发', salary: 22000, age: 35, manager: null },
    { name: '王五', department: '销售', salary: 12000, age: 24, manager: '赵经理' },
    { name: '赵六', department: '销售', salary: 18000, age: 41, manager: null },
    { name: '钱七', department: '市场', salary: 9000, age: 22, manager: '赵经理' },
  ])

  // ===== where + 多条件（对象内多个字段是 AND 关系）=====
  const r1 = await repo.find({ where: { department: '研发' } })
  console.log(
    '① 研发部：',
    r1.map((e) => e.name),
  )

  // ===== order 排序 + select 只取部分字段 =====
  const r2 = await repo.find({
    select: { name: true, salary: true }, // 只查 name 和 salary
    order: { salary: 'DESC' }, // 按薪资降序
  })
  console.log(
    '② 按薪资降序：',
    r2.map((e) => `${e.name}:${e.salary}`),
  )

  // ===== 比较操作符：MoreThanOrEqual / LessThan =====
  const r3 = await repo.findBy({ salary: MoreThanOrEqual(18000) })
  console.log(
    '③ 薪资 >= 18000：',
    r3.map((e) => e.name),
  )

  // ===== Between 区间 =====
  const r4 = await repo.findBy({ age: Between(25, 40) })
  console.log(
    '④ 年龄 25~40：',
    r4.map((e) => `${e.name}(${e.age})`),
  )

  // ===== Like 模糊匹配 =====
  const r5 = await repo.findBy({ name: Like('%三%') })
  console.log(
    '⑤ 名字含“三”：',
    r5.map((e) => e.name),
  )

  // ===== In 在集合内 =====
  const r6 = await repo.findBy({ department: In(['销售', '市场']) })
  console.log(
    '⑥ 销售或市场：',
    r6.map((e) => e.name),
  )

  // ===== IsNull / Not 组合：没有上级的人 =====
  const r7 = await repo.findBy({ manager: IsNull() })
  console.log(
    '⑦ 没有上级：',
    r7.map((e) => e.name),
  )

  // ===== Not 取反 =====
  const r8 = await repo.findBy({ department: Not('研发') })
  console.log(
    '⑧ 非研发部：',
    r8.map((e) => e.name),
  )

  // ===== And 组合多个操作符（同一字段同时满足多个条件）=====
  const r9 = await repo.findBy({ salary: And(MoreThanOrEqual(10000), LessThan(20000)) })
  console.log(
    '⑨ 薪资在 [10000,20000)：',
    r9.map((e) => `${e.name}:${e.salary}`),
  )

  // ===== where 传数组 = OR 关系 =====
  const r10 = await repo.find({
    where: [{ department: '市场' }, { age: MoreThanOrEqual(40) }], // 市场部 OR 年龄>=40
  })
  console.log(
    '⑩ 市场部 或 年龄>=40：',
    r10.map((e) => e.name),
  )

  // ===== findAndCount：同时返回数据和总数（分页常用）=====
  const [list, total] = await repo.findAndCount({ where: { department: '研发' } })
  console.log('⑪ findAndCount 研发部：', list.length, '条，总数', total)

  await dataSource.destroy()
}

main().catch((err) => {
  console.error('❌ 出错了：', err)
  process.exit(1)
})
