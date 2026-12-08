import "reflect-metadata";

import { Logger } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";

import { AppModule } from "./app.module";
import type { Env } from "./common/config/env.schema";
import { ENV } from "./common/config/env.token";

async function bootstrap(): Promise<void> {
    const app = await NestFactory.create(AppModule);
    app.setGlobalPrefix("api");
    app.enableShutdownHooks();

    const env = app.get<Env>(ENV);
    await app.listen(env.PORT);
    Logger.log(`API listening on port ${env.PORT}`, "Bootstrap");
}

void bootstrap();
