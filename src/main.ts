import { HttpAdapterHost, NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { ValidationPipe } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import { join } from 'path';
import helmet from 'helmet';
import { PrismaExceptionFilter } from './prisma-exception.filter.js';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  // ✅ behind a reverse proxy (e.g. Railway) set TRUST_PROXY to the number of
  //    proxy hops, so req.ip is the real client and rate limits are per user
  //    rather than one shared bucket. Leave it unset when nothing sits in
  //    front of the app — otherwise clients could fake X-Forwarded-For.
  if (process.env.TRUST_PROXY) {
    app.set('trust proxy', Number(process.env.TRUST_PROXY));
  }
  // ✅ standard security headers (nosniff, frame-deny, HSTS, CSP…). The
  //    resource policy is relaxed so the frontend, on another origin, can
  //    still load images from /uploads.
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.useStaticAssets(join(process.cwd(), 'uploads'), {
    prefix: '/uploads',
  });
  app.enableCors({ origin: 'http://localhost:3000' });

  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      // ✅ strip any body/query property not declared on the DTO, so clients
      //    can't smuggle extra fields (e.g. `role`) into Prisma writes
      whitelist: true,
    }),
  );

  // ✅ unknown ids / duplicate values from Prisma → 404 / 409, not 500
  app.useGlobalFilters(
    new PrismaExceptionFilter(app.get(HttpAdapterHost).httpAdapter),
  );

  await app.listen(process.env.PORT ?? 4000);
}
void bootstrap();
