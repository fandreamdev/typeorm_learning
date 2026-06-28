import { MysqlDataSourceOptions } from "typeorm/driver/mysql/MysqlDataSourceOptions";
import * as dotenv from "dotenv";

// 加载项目根目录的 .env 文件，把里面的键值注入到 process.env。
// 只需在这里加载一次，所有 import 本模块的案例都会生效。
dotenv.config();

/**
 * 共享数据库连接参数。
 *
 * 改造说明：连接信息改为从【环境变量】读取，不再硬编码密码。
 *  - 真实值放在项目根目录的 .env 文件中（该文件已被 .gitignore 忽略，不会入库）。
 *  - .env.example 是提交到仓库的模板，只含占位说明、不含真实密码。
 *  - 下面的 ?? 提供了默认值，因此即使不创建 .env 也能直接运行（开发便利）；
 *    生产环境应通过真实环境变量覆盖这些默认值。
 *
 * 如果要改连接信息，优先改 .env，而不是改这里。
 */
export const dbConfig = {
  type: "mysql", // 数据库类型，TypeORM 还支持 postgres/sqlite/mssql/oracle 等
  host: process.env.DB_HOST ?? "127.0.0.1", // 数据库地址
  port: Number(process.env.DB_PORT ?? 3306), // 端口（环境变量是字符串，需转数字）
  username: process.env.DB_USERNAME ?? "root", // 用户名
  password: process.env.DB_PASSWORD ?? "", // 密码：默认空，真实值放 .env，避免硬编码
  database: process.env.DB_DATABASE ?? "typeorm_learn", // 学习专用数据库
} satisfies Pick<
  MysqlDataSourceOptions,
  "type" | "host" | "port" | "username" | "password" | "database"
>;
