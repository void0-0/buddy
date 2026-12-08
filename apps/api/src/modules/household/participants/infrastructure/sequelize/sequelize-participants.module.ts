import { Module } from "@nestjs/common";
import { SequelizeModule } from "@nestjs/sequelize";

import { ParticipantRepository } from "../../application/repositories/participant.repository";
import { SequelizeParticipant } from "./models/participant.model";
import { SequelizeParticipantRepository } from "./repositories/sequelize-participant.repository";

@Module({
    imports: [SequelizeModule.forFeature([SequelizeParticipant])],
    providers: [{ provide: ParticipantRepository, useClass: SequelizeParticipantRepository }],
    exports: [ParticipantRepository]
})
export class SequelizeParticipantsModule {}
