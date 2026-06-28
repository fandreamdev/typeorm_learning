/**
 * ============================================================
 * 高级 11：联表查询（JOIN）与子查询（Subquery）全场景
 * ============================================================
 *
 * 本文件系统演示 QueryBuilder 的两大核心能力，用「用户-订单-商品」电商模型承载。
 *
 * 一、JOIN 联表
 *   - leftJoin / innerJoin：联表但【不】把数据填进实体（只用于过滤/聚合）
 *   - leftJoinAndSelect / innerJoinAndSelect：联表【并】把关联数据填进实体
 *   - leftJoinAndMapMany / leftJoinAndMapOne：联表并把结果映射到【任意自定义属性】
 *   - join 时附加 ON 条件
 *
 * 二、Subquery 子查询
 *   - WHERE 中的子查询（IN / 比较）
 *   - FROM 子查询（把子查询当成派生表）
 *   - SELECT 中的标量子查询（addSelect）
 *   - 关联子查询（子查询引用外层别名）
 *
 * 运行：npx ts-node src/03-advanced/11-joins-and-subqueries.ts
 */

import 'reflect-metadata'
import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, OneToMany, DataSource } from 'typeorm'
import { dbConfig } from '../shared/db-config'

@Entity('js_user')
export class ShopUser {
  @PrimaryGeneratedColumn()
  id!: number

  @Column()
  name!: string

  @Column()
  city!: string

  @OneToMany(() => ShopOrder, (o) => o.user)
  orders!: ShopOrder[]
}

@Entity('js_order')
export class ShopOrder {
  @PrimaryGeneratedColumn()
  id!: number

  @Column()
  product!: string

  @Column({ type: 'int' })
  amount!: number // 订单金额

  @ManyToOne(() => ShopUser, (u) => u.orders, { onDelete: 'CASCADE' })
  user!: ShopUser
}

const dataSource = new DataSource({
  ...dbConfig,
  synchronize: true,
  logging: true,
  entities: [ShopUser, ShopOrder],
})

async function seed() {
  const userRepo = dataSource.getRepository(ShopUser)
  const orderRepo = dataSource.getRepository(ShopOrder)
  await orderRepo.deleteAll()
  await userRepo.deleteAll()

  const alice = await userRepo.save({ name: 'Alice', city: '北京' })
  const bob = await userRepo.save({ name: 'Bob', city: '上海' })
  const carol = await userRepo.save({ name: 'Carol', city: '北京' }) // Carol 没有订单

  await orderRepo.save([
    { product: '手机', amount: 3000, user: alice },
    { product: '耳机', amount: 300, user: alice },
    { product: '电脑', amount: 8000, user: bob },
    { product: '键盘', amount: 500, user: bob },
    { product: '鼠标', amount: 100, user: bob },
  ])
  return { alice, bob, carol }
}

async function main() {
  await dataSource.initialize()
  await seed()
  const userRepo = dataSource.getRepository(ShopUser)
  const orderRepo = dataSource.getRepository(ShopOrder)

  // ========================================================
  // 一、JOIN 联表
  // ========================================================

  // ① innerJoinAndSelect：内连接，只返回【有订单】的用户，并带出订单
  // 内连接的特点：没有订单的 Carol 不会出现
  const withOrders = await userRepo
    .createQueryBuilder('u')
    .innerJoinAndSelect('u.orders', 'o')
    .getMany()
  console.log(
    '① innerJoin 有订单的用户：',
    withOrders.map((u) => `${u.name}(${u.orders.length}单)`),
  )

  // ② leftJoinAndSelect：左连接，【所有】用户都返回，没订单的 orders 为空数组
  const allUsers = await userRepo
    .createQueryBuilder('u')
    .leftJoinAndSelect('u.orders', 'o')
    .orderBy('u.id')
    .getMany()
  console.log(
    '② leftJoin 全部用户：',
    allUsers.map((u) => `${u.name}(${u.orders.length}单)`),
  )

  // ③ join + ON 附加条件：只带出金额 >= 1000 的大额订单
  // 条件写在 join 的第三参数里，作用于 ON 而非 WHERE，所以用户依然全部保留
  const withBigOrders = await userRepo
    .createQueryBuilder('u')
    .leftJoinAndSelect('u.orders', 'o', 'o.amount >= :min', { min: 1000 })
    .orderBy('u.id')
    .getMany()
  console.log(
    '③ 只带大额订单(>=1000)：',
    withBigOrders.map((u) => `${u.name}:[${u.orders.map((o) => o.product)}]`),
  )

  // ④ leftJoin（不 Select）+ 聚合：联表只为统计，不需要把订单填进实体
  // 典型：查每个用户的订单数与总消费
  const stats = await userRepo
    .createQueryBuilder('u')
    .leftJoin('u.orders', 'o') // 注意：不是 AndSelect
    .select('u.name', 'name')
    .addSelect('COUNT(o.id)', 'orderCount')
    .addSelect('COALESCE(SUM(o.amount), 0)', 'totalSpent') // COALESCE 处理无订单的 NULL
    .groupBy('u.id')
    .orderBy('totalSpent', 'DESC')
    .getRawMany()
  console.log('④ 各用户消费统计：', stats)

  // ⑤ leftJoinAndMapMany：把 join 结果映射到一个【实体上没有声明的自定义属性】
  // 适合“查用户，顺便挂上他的大额订单到 bigOrders 字段”这种灵活需求
  const mapped = await userRepo
    .createQueryBuilder('u')
    .leftJoinAndMapMany(
      'u.bigOrders', // 映射到的目标属性（实体里没有也行）
      ShopOrder, // 要 join 的实体
      'bo', // 别名
      'bo.userId = u.id AND bo.amount >= :m', // 连接条件
      { m: 1000 },
    )
    .orderBy('u.id')
    .getMany()
  mapped.forEach((u: any) =>
    console.log(
      `⑤ ${u.name} 的大额订单(映射字段 bigOrders)：`,
      (u.bigOrders ?? []).map((o: ShopOrder) => o.product),
    ),
  )

  // ========================================================
  // 二、SUBQUERY 子查询
  // ========================================================

  // ⑥ WHERE + IN 子查询：找出“有大额订单(>=3000)”的用户
  // 子查询返回一批 userId，外层用 IN 过滤
  const heavyBuyers = await userRepo
    .createQueryBuilder('u')
    .where((qb) => {
      const sub = qb
        .subQuery()
        .select('o.userId')
        .from(ShopOrder, 'o')
        .where('o.amount >= :amt', { amt: 3000 }) // 参数直接写在子查询里即可
        .getQuery()
      return 'u.id IN ' + sub // 拼进外层 WHERE
    })
    // 注意：TypeORM 1.x 会自动把子查询回调里的参数（:amt）合并到外层，
    // 所以【不需要】再调用 .setParameter('amt', 3000)。
    // （这是早期 0.2.x 的旧约束，现已不再需要。）
    .getMany()
  console.log(
    '⑥ 有大额订单(>=3000)的用户：',
    heavyBuyers.map((u) => u.name),
  )

  // ⑦ WHERE + 标量比较子查询：找出“金额高于全站平均值”的订单
  const aboveAvg = await orderRepo
    .createQueryBuilder('o')
    .where((qb) => {
      const sub = qb.subQuery().select('AVG(o2.amount)').from(ShopOrder, 'o2').getQuery()
      return 'o.amount > ' + sub
    })
    .orderBy('o.amount', 'DESC')
    .getMany()
  console.log(
    '⑦ 高于平均金额的订单：',
    aboveAvg.map((o) => `${o.product}:${o.amount}`),
  )

  // ⑧ FROM 子查询（派生表）：把“每个用户的总消费”作为子表，再筛出消费 > 3000 的
  // 这种写法等价于 SQL 的 SELECT * FROM (SELECT ...) t WHERE ...
  const richUsers = await dataSource
    .createQueryBuilder()
    .select('t.name', 'name')
    .addSelect('t.total', 'total')
    .from((qb) => {
      return qb
        .select('u.name', 'name')
        .addSelect('SUM(o.amount)', 'total')
        .from(ShopUser, 'u')
        .leftJoin('u.orders', 'o')
        .groupBy('u.id')
    }, 't') // 派生表别名 t
    .where('t.total > :limit', { limit: 3000 })
    .orderBy('t.total', 'DESC')
    .getRawMany()
  console.log('⑧ 总消费>3000的用户(FROM子查询)：', richUsers)

  // ⑨ SELECT 标量子查询（关联子查询）：查每个用户，附带“他的最高单笔订单金额”
  // 子查询引用了外层别名 u.id，属于“关联子查询”
  const withMax = await userRepo
    .createQueryBuilder('u')
    .select('u.name', 'name')
    .addSelect((qb) => {
      return qb.select('MAX(o.amount)', 'max').from(ShopOrder, 'o').where('o.userId = u.id') // 引用外层 u
    }, 'maxOrder')
    .orderBy('u.id')
    .getRawMany()
  console.log('⑨ 各用户最高单笔(SELECT子查询)：', withMax)

  await dataSource.destroy()
}

main().catch((err) => {
  console.error('❌ 出错了：', err)
  process.exit(1)
})
