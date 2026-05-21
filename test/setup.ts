import { ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import * as dotenv from 'dotenv';

dotenv.config({ path: '.env.test' });

export async function createTestApp() {
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();

  const app = moduleRef.createNestApplication();

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  await app.init();

  const prismaService = app.get(PrismaService);

  await cleanDatabase(prismaService);

  return {
    app,
    prismaService,
  };
}

export async function cleanDatabase(prismaService: PrismaService) {
  await prismaService.$transaction([
    prismaService.syncEvent.deleteMany(),
    prismaService.timeOffRequest.deleteMany(),
    prismaService.balance.deleteMany(),
  ]);
}
