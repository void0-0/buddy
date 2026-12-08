import { Injectable, ServiceUnavailableException } from "@nestjs/common";
import { InjectConnection } from "@nestjs/sequelize";
import { Sequelize } from "sequelize-typescript";

export interface HealthStatus {
    database: "ok";
    status: "ok";
}

/** Reports whether the API can reach its database. */
@Injectable()
export class HealthService {
    constructor(@InjectConnection() private readonly sequelize: Sequelize) {}

    public async check(): Promise<HealthStatus> {
        try {
            // Runs `SELECT 1+1 AS result` on a pooled connection.
            await this.sequelize.authenticate();
        } catch (error) {
            throw new ServiceUnavailableException({ database: "down", status: "error" }, { cause: error });
        }

        return { database: "ok", status: "ok" };
    }
}
