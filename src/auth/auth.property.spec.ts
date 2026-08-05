/**
 * Property-Based Tests — Auth Module
 *
 * Feature: simple-blog, Property 12: Invalid login credentials always return 401
 * Validates: Requirements 4.3
 */

// Set env vars at module level, before any NestJS module registration
process.env.ADMIN_USERNAME = 'admin';
process.env.ADMIN_PASSWORD = 'secret';
process.env.JWT_SECRET = 'test-secret';
process.env.JWT_EXPIRATION = '1d';

import { INestApplication, ValidationPipe } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { Test, TestingModule } from '@nestjs/testing';
import * as fc from 'fast-check';
import * as request from 'supertest';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JwtStrategy } from './jwt.strategy';

const ADMIN_USERNAME = process.env.ADMIN_USERNAME;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;

describe('Feature: simple-blog, Property 12: Invalid login credentials always return 401', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [
        PassportModule,
        JwtModule.register({
          secret: process.env.JWT_SECRET,
          signOptions: { expiresIn: process.env.JWT_EXPIRATION ?? '1d' },
        }),
      ],
      controllers: [AuthController],
      providers: [AuthService, JwtStrategy],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true }));
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('Property 12: any (username, password) pair that is not the exact admin credentials returns HTTP 401', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc
          .tuple(fc.string(), fc.string())
          .filter(([u, p]) => u !== ADMIN_USERNAME || p !== ADMIN_PASSWORD),
        async ([username, password]) => {
          const response = await request(app.getHttpServer())
            .post('/auth/login')
            .send({ username, password });

          return response.status === 401;
        },
      ),
      { numRuns: 100 },
    );
  });
});
