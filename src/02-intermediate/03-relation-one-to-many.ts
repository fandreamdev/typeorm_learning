/**
 * ============================================================
 * 中级 03：一对多 / 多对一关系（OneToMany / ManyToOne）
 * ============================================================
 *
 * 核心概念：
 *  - 最常见的关系。例如：一个分类 Category 有多个商品 Item；一个商品属于一个分类。
 *  - 外键永远落在“多”的一方（@ManyToOne 那一侧自动持有外键，无需 @JoinColumn）。
 *  - @OneToMany 是反向的、虚拟的，不在数据库里产生列。
 *
 * 运行：npx ts-node src/02-intermediate/03-relation-one-to-many.ts
 */

import 'reflect-metadata'
import { Entity, PrimaryGeneratedColumn, Column, OneToMany, ManyToOne, DataSource } from 'typeorm'
import { dbConfig } from '../shared/db-config'

@Entity('om_category')
export class Category {
  @PrimaryGeneratedColumn()
  id!: number

  @Column()
  name!: string

  // 一个分类对应多个商品。cascade 让保存分类时可级联保存其下商品。
  @OneToMany(() => Item, (item) => item.category, { cascade: true })
  items!: Item[]
}

@Entity('om_item')
export class Item {
  @PrimaryGeneratedColumn()
  id!: number

  @Column()
  title!: string

  @Column({ type: 'int' })
  price!: number

  // 多个商品属于一个分类。这一侧自动持有外键 categoryId。
  @ManyToOne(() => Category, (category) => category.items, {
    onDelete: 'CASCADE', // 分类被删时，其下商品一并删除（数据库级联）
  })
  category!: Category
}

const dataSource = new DataSource({
  ...dbConfig,
  synchronize: true,
  logging: true,
  entities: [Category, Item],
})

async function main() {
  await dataSource.initialize()
  const categoryRepo = dataSource.getRepository(Category)
  const itemRepo = dataSource.getRepository(Item)

  await itemRepo.deleteAll()
  await categoryRepo.deleteAll()

  // ===== 级联创建：建分类的同时把商品也建出来 =====
  const electronics = categoryRepo.create({
    name: '电子产品',
    items: [
      itemRepo.create({ title: '耳机', price: 199 }),
      itemRepo.create({ title: '充电宝', price: 89 }),
    ],
  })
  await categoryRepo.save(electronics)
  console.log('✅ 分类及其商品级联保存完成，分类 id =', electronics.id)

  // ===== 从“一”查“多”：加载分类下所有商品 =====
  const cat = await categoryRepo.findOne({
    where: { id: electronics.id },
    relations: { items: true },
  })
  console.log(
    '📂 分类「%s」下的商品：',
    cat?.name,
    cat?.items.map((i) => i.title),
  )

  // ===== 从“多”查“一”：查商品并带出它的分类 =====
  const someItem = await itemRepo.findOne({
    where: { title: '耳机' },
    relations: { category: true },
  })
  console.log('📦 商品「%s」属于分类：', someItem?.title, someItem?.category.name)

  // ===== 给已有分类再追加一个商品（设置 category 外键即可）=====
  const newItem = itemRepo.create({ title: '数据线', price: 29, category: electronics })
  await itemRepo.save(newItem)
  const after = await categoryRepo.findOne({
    where: { id: electronics.id },
    relations: { items: true },
  })
  console.log('➕ 追加后商品数：', after?.items.length)

  // ===== 删除分类，验证级联删除商品 =====
  await categoryRepo.delete({ id: electronics.id })
  console.log('🗑️  删除分类后，剩余商品总数：', await itemRepo.count())

  await dataSource.destroy()
}

main().catch((err) => {
  console.error('❌ 出错了：', err)
  process.exit(1)
})
