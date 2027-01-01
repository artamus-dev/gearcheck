import { Logger, Module, StandardSchemaValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { NextFunction, Request, Response } from 'express';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { Db } from './db.js';
import { GearController, GearService, PlacesController } from './gear.js';
import { mcpRoute } from './mcp.js';
import { ModelService } from './model.service.js';
import { ROOT } from './root.js';
import { TripsController, TripsService } from './trips.js';
import { WishesController } from './wishes.js';

@Module({
  controllers: [GearController, PlacesController, TripsController, WishesController],
  providers: [Db, GearService, ModelService, TripsService],
})
class AppModule {}

const envFile = resolve(ROOT, '.env');
if (existsSync(envFile)) process.loadEnvFile(envFile);

const app = await NestFactory.create<NestExpressApplication>(AppModule);
app.setGlobalPrefix('api');
app.useBodyParser('json', { limit: '3mb' });
app.useGlobalPipes(new StandardSchemaValidationPipe());
app.enableShutdownHooks();
app.use('/mcp', mcpRoute(app.get(GearService), app.get(TripsService)));

const web = resolve(ROOT, 'web/dist');
if (existsSync(web)) {
  app.useStaticAssets(web);
  app.use((req: Request, res: Response, next: NextFunction) => {
    if (req.method !== 'GET' || req.path.startsWith('/api')) return next();
    // With `root`, a dot-folder above the repository does not make Express answer 404.
    res.sendFile('index.html', { root: web });
  });
}

const port = Number(process.env.PORT ?? 3000);
await app.listen(port, '0.0.0.0');
const model = app.get(ModelService).info();
new Logger('gearcheck').log(
  `http://localhost:${port} (packing lists: ${model ? `${model.model} on ${model.host}` : 'built-in rules'})`,
);
