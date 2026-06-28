/**
 * ============================================================
 * 高级 09：关系加载策略 —— 急加载(eager) / 懒加载(lazy) / 显式加载
 * ============================================================
 *
 * 核心概念，关联数据有三种加载方式：
 *  1) 显式加载：查询时用 relations:{...} 或 join 主动带出（最可控，推荐）。
 *  2) 急加载 eager:true：每次 find 自动带出关联（方便但易过度查询）。
 *  3) 懒加载 lazy：属性类型声明为 Promise<T>，访问时才发查询（按需，但要 await）。
 *
 * 运行：npx ts-node src/03-advanced/09-lazy-eager-loading.ts
 */

import 'reflect-metadata'
import { Entity, PrimaryGeneratedColumn, Column, OneToMany, ManyToOne, DataSource } from 'typeorm'
import { dbConfig } from '../shared/db-config'

@Entity('le_country')
export class Country {
  @PrimaryGeneratedColumn()
  id!: number

  @Column()
  name!: string

  // 懒加载：类型是 Promise<City[]>，访问 country.cities 时才真正查库
  @OneToMany(() => City, (city) => city.country)
  cities!: Promise<City[]>
}

@Entity('le_city')
export class City {
  @PrimaryGeneratedColumn()
  id!: number

  @Column()
  name!: string

  // 急加载：每次查 City 都会自动把它的 country 一起带出
  @ManyToOne(() => Country, (country) => country.cities, { eager: true })
  country!: Country
}

const dataSource = new DataSource({
  ...dbConfig,
  synchronize: true,
  logging: true,
  entities: [Country, City],
})

async function main() {
  await dataSource.initialize()
  const countryRepo = dataSource.getRepository(Country)
  const cityRepo = dataSource.getRepository(City)

  await cityRepo.deleteAll()
  await countryRepo.deleteAll()

  const china = await countryRepo.save({ name: '中国' })
  await cityRepo.save([
    { name: '北京', country: china },
    { name: '上海', country: china },
  ])

  // ===== 急加载演示：查 City 时自动带出 country，无需写 relations =====
  const cities = await cityRepo.find()
  console.log(
    '🌆 急加载：查城市自动带出国家 →',
    cities.map((c) => `${c.name}@${c.country.name}`),
  )

  // ===== 懒加载演示：cities 是 Promise，必须 await 才拿到数据 =====
  const country = await countryRepo.findOneByOrFail({ id: china.id })
  // 此刻还没查 cities；下面这行才触发查询
  const cityList = await country.cities // 注意 await
  console.log(
    '🏙️  懒加载：访问时才查 →',
    cityList.map((c) => c.name),
  )

  // ===== 显式加载演示：用 relations 主动控制要不要带关联 =====
  const explicit = await countryRepo.find({ relations: { cities: true } })
  // 用显式 relations 时，懒属性也会被预先填充
  console.log(
    '🎯 显式加载 relations：',
    (await explicit[0].cities).map((c) => c.name),
  )

  await dataSource.destroy()
}

main().catch((err) => {
  console.error('❌ 出错了：', err)
  process.exit(1)
})
