import { DataSource } from 'typeorm';

const dbHost = process.env.DB_HOST ?? 'localhost';
const dbPort = parseInt(process.env.DB_PORT ?? '5432', 10);
const dbUsername = process.env.DB_USERNAME ?? 'blog';
const dbPassword = process.env.DB_PASSWORD ?? 'blog';
const dbName = process.env.DB_NAME ?? 'blog';

export const AppDataSource = new DataSource({
  type: 'postgres',
  host: dbHost,
  port: dbPort,
  username: dbUsername,
  password: dbPassword,
  database: dbName,
  entities: [__dirname + '/../**/*.entity{.ts,.js}'],
  synchronize: true,
});
