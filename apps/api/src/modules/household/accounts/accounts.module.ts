import { Module } from "@nestjs/common";

import { AccountsService } from "./application/services/accounts.service";
import { AccountsController } from "./http/accounts.controller";
import { SequelizeAccountsModule } from "./infrastructure/sequelize/sequelize-accounts.module";

@Module({
    imports: [SequelizeAccountsModule],
    controllers: [AccountsController],
    providers: [AccountsService],
    exports: [AccountsService]
})
export class AccountsModule {}
