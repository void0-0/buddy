import { Global, Module } from "@nestjs/common";

import { ENV } from "./env.token";
import { loadEnv } from "./load-env";

/** Validates the environment once at boot and exposes it under the {@link ENV} token. */
@Global()
@Module({
    providers: [{ provide: ENV, useFactory: loadEnv }],
    exports: [ENV]
})
export class ConfigModule {}
