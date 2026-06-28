# TypeORM 从入门到高级 · 案例集

一套循序渐进的 TypeORM 1.x 学习案例，基于 **MySQL 8**。每个用法都是**单独一个文件、可独立运行、带详细中文注释**。

## 环境

- TypeORM `1.x`（支持 ES2023+）+ `mysql2` 驱动
- MySQL 已连接：`127.0.0.1:3306`，库 `typeorm_learn`（已自动创建）
- 连接参数集中在 [src/shared/db-config.ts](src/shared/db-config.ts)，**改密码只改这一处**

## 如何运行

每个案例都能单独跑。文件里大多 `synchronize: true`，会自动根据实体建表，无需手动建表：

```bash
npx ts-node src/01-basics/03-repository-crud.ts   # 运行某个案例
npm run build                                      # 一次性类型检查全部案例（tsc --noEmit）
```

> 案例运行时通常会先清空自己用到的表再插入演示数据，可反复运行、结果稳定。

## 案例目录

### 一、入门 [src/01-basics/](src/01-basics/)

| 文件 | 主题 | 关键点 |
|------|------|--------|
| [01-datasource-connection.ts](src/01-basics/01-datasource-connection.ts) | DataSource 连接 | `new DataSource` → `initialize()` → `destroy()`，`synchronize`/`logging` |
| [02-entity-and-columns.ts](src/01-basics/02-entity-and-columns.ts) | 实体与列 | `@Entity` `@Column`，类型/长度/默认值/枚举/json/decimal，自动时间戳 |
| [03-repository-crud.ts](src/01-basics/03-repository-crud.ts) | 基础 CRUD | `create/save/find/findOneBy/update/remove/delete/count` |
| [04-entity-manager.ts](src/01-basics/04-entity-manager.ts) | EntityManager | 不绑定单实体的统一管理器，操作多种实体 |

### 二、中级 [src/02-intermediate/](src/02-intermediate/)

| 文件 | 主题 | 关键点 |
|------|------|--------|
| [01-find-options-operators.ts](src/02-intermediate/01-find-options-operators.ts) | 查询选项与操作符 | `where/order/select/skip/take`，`LessThan/Between/Like/In/IsNull/Not/And`，OR 数组，`findAndCount` |
| [02-relation-one-to-one.ts](src/02-intermediate/02-relation-one-to-one.ts) | 一对一 | `@OneToOne` `@JoinColumn`，`cascade`，`relations`，`Relation<T>` 防循环引用 |
| [03-relation-one-to-many.ts](src/02-intermediate/03-relation-one-to-many.ts) | 一对多/多对一 | `@OneToMany` `@ManyToOne`，外键在“多”侧，`onDelete:'CASCADE'` |
| [04-relation-many-to-many.ts](src/02-intermediate/04-relation-many-to-many.ts) | 多对多 | `@ManyToMany` `@JoinTable`，自动中间表，关系增删改 |
| [05-query-builder-basics.ts](src/02-intermediate/05-query-builder-basics.ts) | QueryBuilder 基础 | 链式 `where/andWhere/orderBy`，参数占位符，`groupBy/having`，`getMany/getRawMany`，分页 |
| [06-tree-entities.ts](src/02-intermediate/06-tree-entities.ts) | 树形结构 | `@Tree('closure-table')` `@TreeParent/@TreeChildren`，`findRoots/findTrees/findDescendantsTree/findAncestors` |

### 三、高级 [src/03-advanced/](src/03-advanced/)

| 文件 | 主题 | 关键点 |
|------|------|--------|
| [01-query-builder-advanced.ts](src/03-advanced/01-query-builder-advanced.ts) | QueryBuilder 进阶 | `leftJoinAndSelect/innerJoin`，子查询，`getManyAndCount`，批量 `update/insert` |
| [02-transaction.ts](src/03-advanced/02-transaction.ts) | 事务 | `dataSource.transaction`（提交/回滚），`QueryRunner` 手动控制，`increment/decrement` |
| [03-soft-delete.ts](src/03-advanced/03-soft-delete.ts) | 软删除 | `@DeleteDateColumn`，`softDelete/restore`，`withDeleted` |
| [04-hooks-and-subscriber.ts](src/03-advanced/04-hooks-and-subscriber.ts) | 生命周期钩子与订阅者 | `@BeforeInsert/@BeforeUpdate/@AfterLoad`，`EntitySubscriber` |
| [05-entity-inheritance.ts](src/03-advanced/05-entity-inheritance.ts) | 实体继承 | 抽象基类复用列，单表继承 `@TableInheritance/@ChildEntity` |
| [06-indices.ts](src/03-advanced/06-indices.ts) | 索引与唯一约束 | `@Index` 单列/复合/唯一，`SHOW INDEX`，`EXPLAIN` 验证命中 |
| [07-custom-repository.ts](src/03-advanced/07-custom-repository.ts) | 自定义仓库 | `getRepository().extend({...})` 封装业务查询 |
| [08-migration.ts](src/03-advanced/08-migration.ts) | 迁移 | `MigrationInterface` `up/down`，`runMigrations/undoLastMigration` |
| [09-lazy-eager-loading.ts](src/03-advanced/09-lazy-eager-loading.ts) | 加载策略 | 显式 `relations` / 急加载 `eager` / 懒加载 `Promise<T>` |
| [10-raw-cache-locking.ts](src/03-advanced/10-raw-cache-locking.ts) | 原生SQL/缓存/乐观锁 | `dataSource.query` 参数化，`.cache()`，`@VersionColumn` |
| [11-joins-and-subqueries.ts](src/03-advanced/11-joins-and-subqueries.ts) | 联表与子查询全场景 | `innerJoin/leftJoinAndSelect/leftJoinAndMapMany`，join ON 条件；WHERE/FROM/SELECT 子查询、关联子查询 |
| [12-join-without-relation.ts](src/03-advanced/12-join-without-relation.ts) | 无外键/无关系时 JOIN | 显式 `leftJoin(实体/表名, 别名, ON条件)`，`getRawMany`，`leftJoinAndMapOne` 映射到自定义属性，带参数多条件 ON |

## 学习建议

按入门 → 中级 → 高级顺序逐个运行、对照注释与控制台输出。把某个案例的 `logging` 改成 `true`，能看到 TypeORM 实际生成的 SQL，对理解 ORM 行为非常有帮助。

## 重要提示

- `synchronize: true` 仅用于学习/开发，**生产环境务必关闭并改用迁移**（见高级 08）。
- QueryBuilder 与原生 SQL 一律用**参数占位符**（`:name` / `?`），不要字符串拼接，防 SQL 注入。
