import "reflect-metadata";

import { Logger } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { SwaggerModule } from "@nestjs/swagger";

import { AppModule } from "./app.module";
import type { Env } from "./common/config/env.schema";
import { loadEnv } from "./common/config/load-env";
import { createOpenApiDocument } from "./common/openapi/create-openapi-document";
import { configureApp } from "./configure-app";

async function bootstrap(): Promise<void> {
    const env = loadEnvOrExit();

    const app = await NestFactory.create(AppModule);
    configureApp(app);
    app.enableShutdownHooks();

    const document = createOpenApiDocument(app);
    SwaggerModule.setup("api/docs", app, document, { jsonDocumentUrl: "api/docs-json" });

    await app.listen(env.PORT);
    Logger.log(`API listening on port ${env.PORT}`, "Bootstrap");
}

/** Validates the environment before anything else, and exits with a readable message when it is invalid. */
function loadEnvOrExit(): Env {
    try {
        return loadEnv();
    } catch (error) {
        Logger.error(error instanceof Error ? error.message : String(error), "Bootstrap");
        process.exit(1);
    }
}

void bootstrap();
