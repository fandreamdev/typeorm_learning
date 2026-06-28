/**
 * ============================================================
 * 中级 06：树形结构（Tree Entities）—— 自关联的层级数据
 * ============================================================
 *
 * 核心概念：
 *  - 当一张表的记录之间存在“父-子”层级时（部门、菜单、评论、分类树），
 *    用 @Tree 把实体标记为树形实体。
 *  - @TreeParent 指向父节点，@TreeChildren 指向子节点集合（都是自关联）。
 *  - TreeRepository 提供专门的层级查询：
 *    findRoots / findTrees / findDescendantsTree / findAncestors ...
 *
 * TypeORM 支持 4 种树存储模型，本例用最常用的两种思路演示：
 *   - "closure-table"（闭包表，本文件采用）：额外用一张表记录所有祖先-后代对，
 *     查询子树/祖先链都很高效，是通用首选。
 *   - 其它：'materialized-path'（物化路径）、'nested-set'、'adjacency-list'（仅父id）。
 *
 * 运行：npx ts-node src/02-intermediate/06-tree-entities.ts
 */

import "reflect-metadata";
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  Tree,
  TreeParent,
  TreeChildren,
  DataSource,
} from "typeorm";
import { dbConfig } from "../shared/db-config";

// @Tree 指定存储模型；这里用闭包表 closure-table
@Entity("tree_department")
@Tree("closure-table")
export class Department {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column()
  name!: string;

  // 子节点集合（一个部门下的下级部门）
  @TreeChildren()
  children!: Department[];

  // 父节点（上级部门）；根节点的 parent 为 null
  @TreeParent()
  parent!: Department | null;
}

const dataSource = new DataSource({
  ...dbConfig,
  synchronize: true,
  logging: false,
  entities: [Department],
});

async function main() {
  await dataSource.initialize();

  // 树形实体要用专门的 getTreeRepository
  const repo = dataSource.getTreeRepository(Department);

  // 清空：tree_department 有指向自己的外键(parentId)，直接删主表会触发外键约束。
  // 正确顺序：先清闭包表 → 再把所有 parentId 置空(断开自引用) → 最后删主表。
  await dataSource.query("DELETE FROM tree_department_closure");
  await dataSource.query("UPDATE tree_department SET parentId = NULL");
  await repo.deleteAll();

  // ===== 构建一棵部门树 =====
  //   总公司
  //   ├── 技术中心
  //   │   ├── 后端组
  //   │   └── 前端组
  //   └── 市场中心
  //       └── 品牌组
  const root = await repo.save({ name: "总公司", parent: null });

  const tech = await repo.save({ name: "技术中心", parent: root });
  const market = await repo.save({ name: "市场中心", parent: root });

  const backend = await repo.save({ name: "后端组", parent: tech });
  await repo.save({ name: "前端组", parent: tech });
  await repo.save({ name: "品牌组", parent: market });
  console.log("✅ 部门树已建立");

  // ===== ① findRoots：找所有根节点 =====
  const roots = await repo.findRoots();
  console.log("① 根节点：", roots.map((d) => d.name));

  // ===== ② findTrees：把整棵树以嵌套结构返回 =====
  const trees = await repo.findTrees();
  // 写个小函数把树打印成缩进文本，直观看层级
  const print = (node: Department, depth = 0): string => {
    const line = "  ".repeat(depth) + "└ " + node.name;
    const childLines = (node.children ?? []).map((c) => print(c, depth + 1));
    return [line, ...childLines].join("\n");
  };
  console.log("② 完整树形结构：\n" + trees.map((t) => print(t)).join("\n"));

  // ===== ③ findDescendantsTree：查某节点的子树（含自己）=====
  const techNode = await repo.findOneByOrFail({ id: tech.id });
  const techTree = await repo.findDescendantsTree(techNode);
  console.log("③ 技术中心的子树：\n" + print(techTree));

  // ===== ④ findDescendants：查某节点的所有后代（扁平列表）=====
  const techDescendants = await repo.findDescendants(techNode);
  console.log("④ 技术中心的所有后代（含自己）：", techDescendants.map((d) => d.name));

  // ===== ⑤ findAncestors：查某节点的所有祖先（向上的链路）=====
  const backendNode = await repo.findOneByOrFail({ id: backend.id });
  const ancestors = await repo.findAncestors(backendNode);
  console.log("⑤ 后端组的祖先链（含自己）：", ancestors.map((d) => d.name));

  // ===== ⑥ countDescendants：统计后代数量 =====
  const count = await repo.countDescendants(techNode);
  console.log("⑥ 技术中心后代数量（含自己）：", count);

  await dataSource.destroy();
}

main().catch((err) => {
  console.error("❌ 出错了：", err);
  process.exit(1);
});
