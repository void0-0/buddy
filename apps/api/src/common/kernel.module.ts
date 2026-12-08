import { Global, Module } from "@nestjs/common";
import { APP_FILTER, APP_PIPE } from "@nestjs/core";

import { Clock } from "./clock/clock";
import { SystemClock } from "./clock/system-clock";
import { ArkValidationPipe } from "./http/ark-validation.pipe";
import { DomainExceptionFilter } from "./http/domain-exception.filter";
import { IdGenerator } from "./ids/id-generator";
import { UuidV7IdGenerator } from "./ids/uuid-v7-id-generator";

/** Shared kernel: request validation, domain-error mapping, the clock and the id generator. */
@Global()
@Module({
    providers: [
        { provide: APP_PIPE, useClass: ArkValidationPipe },
        { provide: APP_FILTER, useClass: DomainExceptionFilter },
        { provide: Clock, useClass: SystemClock },
        { provide: IdGenerator, useClass: UuidV7IdGenerator }
    ],
    exports: [Clock, IdGenerator]
})
export class KernelModule {}
