import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../prisma/generated/prisma/client';
import { Pool } from 'pg';

@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  private static pool: Pool;
  constructor() {
    // Create postgres pool only once across the entire app
    if (!PrismaService.pool) {
      const isProduction = process.env.NODE_ENV === 'production';
      const connectionString = process.env.DATABASE_URL!;
      if (!connectionString) {
        throw new Error('DATABASE_URL environment variable is not set');
      }
      console.log('Initializing Prisma connection pool...');
      const needsSSL =
        isProduction || connectionString?.includes('sslmode=require');
      PrismaService.pool = new Pool({
        connectionString,
        ssl: needsSSL
          ? {
              rejectUnauthorized: false, // Azure PostgreSQL requires SSL
            }
          : false,
        // Optimized for Azure Managed PostgreSQL
        max: 15, // Maximum pool size (Azure recommends lower for better connection management)
        min: 2, // Minimum idle connections to keep warm
        idleTimeoutMillis: 30000, // 30s - Release idle connections faster
        connectionTimeoutMillis: 10000, // 10s - Fail fast on connection issues
        statement_timeout: 30000, // 30s - Prevent long-running queries from causing timeouts
        query_timeout: 30000, // 30s - Query timeout at PG level (prevents 504 errors)
        keepAlive: true, // Enable TCP keep-alive
        keepAliveInitialDelayMillis: 0, // Start keep-alive immediately
      });
      // Handle pool errors to prevent app crashes
      PrismaService.pool.on('error', (err: unknown) => {
        console.error('Unexpected error on idle client', err);
      });
      console.log('Connection pool initialized successfully');
    }
    // Ensure pool is initialized before creating adapter
    if (!PrismaService.pool) {
      throw new Error('Failed to initialize database connection pool');
    }
    // Attach Prisma driver adapter
    const adapter = new PrismaPg(PrismaService.pool);
    super({
      adapter,
      log: ['error', 'warn'], // optional 'query',
    });
  }

  async onModuleInit() {
    await this.$connect();
    console.log('Prisma connected to database...');
  }

  async onModuleDestroy() {
    await this.$disconnect();
    await PrismaService.pool?.end();
    console.log('Prisma disconnected from database...');
  }
}
