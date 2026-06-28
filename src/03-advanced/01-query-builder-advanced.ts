/**
 * ============================================================
 * 高级 01：QueryBuilder 进阶 —— 联表、子查询、分页、批量更新
 * ============================================================
 *
 * 核心概念：
 *  - leftJoinAndSelect：联表并把关联数据填充进实体。
 *  - 子查询：subQuery / 在 where 中嵌套查询。
 *  - getManyAndCount：分页同时拿总数。
 *  - QueryBuilder 也能做批量 update / delete / insert（直接生成 SQL，不经实体）。
 *
 * 运行：npx ts-node src/03-advanced/01-query-builder-advanced.ts
 */

import 'reflect-metadata'
import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, OneToMany, DataSource } from 'typeorm'
import { dbConfig } from '../shared/db-config'

@Entity('qba_author')
export class BlogAuthor {
  @PrimaryGeneratedColumn()
  id!: number

  @Column()
  name!: string

  @OneToMany(() => BlogPost, (post) => post.author)
  posts!: BlogPost[]
}

@Entity('qba_post')
export class BlogPost {
  @PrimaryGeneratedColumn()
  id!: number

  @Column()
  title!: string

  @Column({ type: 'int', default: 0 })
  views!: number

  @ManyToOne(() => BlogAuthor, (author) => author.posts, { onDelete: 'CASCADE' })
  author!: BlogAuthor
}

const dataSource = new DataSource({
  ...dbConfig,
  synchronize: true,
  logging: true,
  entities: [BlogAuthor, BlogPost],
})

async function main() {
  await dataSource.initialize()
  const authorRepo = dataSource.getRepository(BlogAuthor)
  const postRepo = dataSource.getRepository(BlogPost)

  await postRepo.deleteAll()
  await authorRepo.deleteAll()

  const a1 = await authorRepo.save({ name: '鲁迅' })
  const a2 = await authorRepo.save({ name: '老舍' })
  await postRepo.save([
    { title: '狂人日记', views: 1000, author: a1 },
    { title: '阿Q正传', views: 800, author: a1 },
    { title: '骆驼祥子', views: 600, author: a2 },
    { title: '茶馆', views: 1200, author: a2 },
  ])

  // ===== ① leftJoinAndSelect：作者带出他的文章 =====
  const authorsWithPosts = await authorRepo
    .createQueryBuilder('a')
    .leftJoinAndSelect('a.posts', 'p') // 把 a.posts 联进来，别名 p
    .orderBy('a.id')
    .addOrderBy('p.views', 'DESC')
    .getMany()
  authorsWithPosts.forEach((a) =>
    console.log(
      `① ${a.name} 的文章：`,
      a.posts.map((p) => `${p.title}(${p.views})`),
    ),
  )

  // ===== ② innerJoin + 条件：只要有高浏览文章的作者 =====
  const hotAuthors = await authorRepo
    .createQueryBuilder('a')
    .innerJoin('a.posts', 'p', 'p.views > :v', { v: 1000 }) // join 时附加条件
    .getMany()
  console.log(
    '② 拥有浏览量>1000文章的作者：',
    hotAuthors.map((a) => a.name),
  )

  // ===== ③ 子查询：查浏览量高于全站平均值的文章 =====
  const avgSub = (qb: any) => qb.subQuery().select('AVG(p2.views)').from(BlogPost, 'p2').getQuery()
  const aboveAvg = await postRepo
    .createQueryBuilder('p')
    .where('p.views > ' + avgSub(postRepo.createQueryBuilder())) // 嵌入子查询
    .getMany()
  console.log(
    '③ 浏览量高于平均值的文章：',
    aboveAvg.map((p) => p.title),
  )

  // ===== ④ 分页 getManyAndCount =====
  const [pageData, totalCount] = await postRepo
    .createQueryBuilder('p')
    .orderBy('p.views', 'DESC')
    .skip(0)
    .take(2)
    .getManyAndCount()
  console.log(
    '④ 浏览量前2 + 总数：',
    pageData.map((p) => p.title),
    '/ 总',
    totalCount,
  )

  // ===== ⑤ 批量更新：所有文章浏览量 +100（不读实体，直接 UPDATE）=====
  await postRepo
    .createQueryBuilder()
    .update(BlogPost)
    .set({ views: () => 'views + 100' }) // 用函数表达 SQL 片段
    .where('views < :v', { v: 1000 })
    .execute()
  const afterUpdate = await postRepo.find({ order: { title: 'ASC' } })
  console.log(
    '⑤ 批量+100后：',
    afterUpdate.map((p) => `${p.title}:${p.views}`),
  )

  // ===== ⑥ 批量插入（QueryBuilder insert，性能优于逐条 save）=====
  await postRepo
    .createQueryBuilder()
    .insert()
    .into(BlogPost)
    .values([
      { title: '野草', views: 300, author: a1 },
      { title: '朝花夕拾', views: 450, author: a1 },
    ])
    .execute()
  console.log('⑥ 批量插入后文章总数：', await postRepo.count())

  await dataSource.destroy()
}

main().catch((err) => {
  console.error('❌ 出错了：', err)
  process.exit(1)
})
