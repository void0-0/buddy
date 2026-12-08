import { Module } from "@nestjs/common";

import { ParticipantsService } from "./application/services/participants.service";
import { ParticipantsController } from "./http/participants.controller";
import { SequelizeParticipantsModule } from "./infrastructure/sequelize/sequelize-participants.module";

@Module({
    imports: [SequelizeParticipantsModule],
    controllers: [ParticipantsController],
    providers: [ParticipantsService],
    exports: [ParticipantsService]
})
export class ParticipantsModule {}
