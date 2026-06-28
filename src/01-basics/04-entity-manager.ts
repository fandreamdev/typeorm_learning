/**
 * ============================================================
 * 入门 04：EntityManager —— 不绑定单个实体的统一管理器
 * ============================================================
 *
 * 核心概念：
 *  - Repository 是“专属某个实体”的操作入口；
 *    EntityManager 是“可操作所有实体”的统一入口，方法几乎一样，但每次要传实体类。
 *  - dataSource.manager 就是默认的 EntityManager。
 *  - 适合需要在一个地方操作多种实体的场景（事务里尤其常用，见高级篇）。
 *
 * 运行：npx ts-node src/01-basics/04-entity-manager.ts
 */

import 'reflect-metadata'
import { Entity, PrimaryGeneratedColumn, Column, DataSource } from 'typeorm'
import { dbConfig } from '../shared/db-config'

@Entity('em_book')
export class Book {
  @PrimaryGeneratedColumn()
  id!: number

  @Column()
  title!: string

  @Column()
  author!: string
}

@Entity('em_author')
export class Author {
  @PrimaryGeneratedColumn()
  id!: number

  @Column()
  name!: string
}

const dataSource = new DataSource({
  ...dbConfig,
  synchronize: true,
  logging: false,
  entities: [Book, Author],
})

async function main() {
  await dataSource.initialize()

  // manager 可以直接操作任意实体，第一个参数传实体类
  const manager = dataSource.manager

  await manager.clear(Book)
  await manager.clear(Author)

  // 用同一个 manager 操作两种不同的实体
  const book = await manager.save(Book, { title: '深入理解计算机系统', author: 'Bryant' })
  const author = await manager.save(Author, { name: 'Bryant' })
  console.log('✅ 用同一个 manager 保存了 Book 和 Author：', book.id, author.id)

  // 查询同样要传实体类
  const books = await manager.find(Book)
  const authors = await manager.find(Author)
  console.log('📚 Book 数量：', books.length, '| Author 数量：', authors.length)

  // manager 也能拿到具体的 repository（二者底层是相通的）
  const bookRepo = manager.getRepository(Book)
  console.log('🔄 manager.getRepository(Book) 拿到的总数：', await bookRepo.count())

  const newBooks = [
    { title: 'rust学习1', author: 'rust' },
    { title: 'rust学习2', author: 'rust' },
  ]

  const insertResult = await manager.insert(Book, newBooks)
  console.log('insertResult:', insertResult)

  const all = await manager.find(Book)
  console.log('all: ', all)
  await manager.remove(Book, newBooks)
  const all1 = await manager.find(Book)
  console.log('all1: ', all1)

  await dataSource.destroy()
}

main().catch((err) => {
  console.error('❌ 出错了：', err)
  process.exit(1)
})
