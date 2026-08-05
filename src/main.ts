import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import { join } from 'path';
import * as dotenv from 'dotenv';
import { AppModule } from './app.module';
import { AppConfig } from './config/app.config';

// Carregar variáveis de ambiente do arquivo .env
dotenv.config({ path: join(__dirname, '..', '.env') });

async function bootstrap(): Promise<void> {
  // Validar variáveis de ambiente obrigatórias antes de iniciar
  AppConfig.validateEnv();

  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  // Apply global validation pipe with whitelist to strip unknown properties
  app.useGlobalPipes(new ValidationPipe({ whitelist: true }));

  // Serve static assets from the public/ directory at the project root
  app.useStaticAssets(join(__dirname, '..', 'public'));

  await app.listen(3000);
}

bootstrap();
