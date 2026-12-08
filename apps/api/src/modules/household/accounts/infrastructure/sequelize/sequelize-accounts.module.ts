import { Module } from "@nestjs/common";
import { SequelizeModule } from "@nestjs/sequelize";

import { AccountRepository } from "../../application/repositories/account.repository";
import { SequelizeAccount } from "./models/account.model";
import { SequelizeAccountRepository } from "./repositories/sequelize-account.repository";

@Module({
    imports: [SequelizeModule.forFeature([SequelizeAccount])],
    providers: [{ provide: AccountRepository, useClass: SequelizeAccountRepository }],
    exports: [AccountRepository]
})
export class SequelizeAccountsModule {}
