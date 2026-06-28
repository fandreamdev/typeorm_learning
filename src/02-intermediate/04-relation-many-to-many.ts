/**
 * ============================================================
 * 中级 04：多对多关系（ManyToMany）
 * ============================================================
 *
 * 核心概念：
 *  - 例如：学生 Student 与 课程 Course，一个学生选多门课，一门课有多个学生。
 *  - @ManyToMany + @JoinTable：JoinTable 放在拥有方，TypeORM 会自动创建中间表。
 *  - 中间表（join table）默认包含两侧的主键作为联合外键。
 *
 * 运行：npx ts-node src/02-intermediate/04-relation-many-to-many.ts
 */

import 'reflect-metadata'
import { Entity, PrimaryGeneratedColumn, Column, ManyToMany, JoinTable, DataSource } from 'typeorm'
import { dbConfig } from '../shared/db-config'

@Entity('mm_course')
export class Course {
  @PrimaryGeneratedColumn()
  id!: number

  @Column()
  name!: string

  // 反向侧：不需要 @JoinTable
  @ManyToMany(() => Student, (student) => student.courses)
  students!: Student[]
}

@Entity('mm_student')
export class Student {
  @PrimaryGeneratedColumn()
  id!: number

  @Column()
  name!: string

  /**
   * 拥有方：用 @JoinTable 指定，TypeORM 自动创建中间表 mm_student_courses_mm_course。
   * cascade 让保存学生时可一并保存新课程。
   */
  @ManyToMany(() => Course, (course) => course.students, { cascade: true })
  @JoinTable()
  courses!: Course[]
}

const dataSource = new DataSource({
  ...dbConfig,
  synchronize: true,
  logging: true,
  entities: [Student, Course],
})

async function main() {
  await dataSource.initialize()
  const studentRepo = dataSource.getRepository(Student)
  const courseRepo = dataSource.getRepository(Course)

  // 清空中间表与两张主表
  await dataSource.query('DELETE FROM mm_student_courses_mm_course')
  await studentRepo.deleteAll()
  await courseRepo.deleteAll()

  // 先建几门课
  const math = await courseRepo.save(courseRepo.create({ name: '高等数学' }))
  const english = await courseRepo.save(courseRepo.create({ name: '大学英语' }))
  const physics = await courseRepo.save(courseRepo.create({ name: '大学物理' }))

  // ===== 学生选课：把课程数组挂到学生上 =====
  const alice = studentRepo.create({ name: 'Alice', courses: [math, english] })
  const bob = studentRepo.create({ name: 'Bob', courses: [math, physics] })
  await studentRepo.save([alice, bob])
  console.log('✅ 选课关系保存完成')

  // ===== 查学生带出所选课程 =====
  const aliceFull = await studentRepo.findOne({
    where: { id: alice.id },
    relations: { courses: true },
  })
  console.log(
    '🎓 Alice 选了：',
    aliceFull?.courses.map((c) => c.name),
  )

  // ===== 反向查：某门课有哪些学生 =====
  const mathFull = await courseRepo.findOne({
    where: { id: math.id },
    relations: { students: true },
  })
  console.log(
    '📘 高等数学的学生：',
    mathFull?.students.map((s) => s.name),
  )

  // ===== 修改关系：给 Alice 退掉英语、加上物理 =====
  if (aliceFull) {
    aliceFull.courses = [math, physics] // 直接重设数组，save 时会同步中间表
    await studentRepo.save(aliceFull)
    const reloaded = await studentRepo.findOne({
      where: { id: alice.id },
      relations: { courses: true },
    })
    console.log(
      '🔄 Alice 调整后所选课程：',
      reloaded?.courses.map((c) => c.name),
    )
  }

  await dataSource.destroy()
}

main().catch((err) => {
  console.error('❌ 出错了：', err)
  process.exit(1)
})
