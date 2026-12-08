import { Global, Module } from "@nestjs/common";
import { APP_FILTER, APP_PIPE } from "@nestjs/core";

import { Clock } from "./clock/clock";
import { SystemClock } from "./clock/system-clock";
import { ArkValidationPipe } from "./http/ark-validation.pipe";
import { DomainExceptionFilter } from "./http/domain-exception.filter";

/** Shared kernel: request validation, domain-error mapping and the clock. */
@Global()
@Module({
    providers: [
        { provide: APP_PIPE, useClass: ArkValidationPipe },
        { provide: APP_FILTER, useClass: DomainExceptionFilter },
        { provide: Clock, useClass: SystemClock }
    ],
    exports: [Clock]
})
export class KernelModule {}
