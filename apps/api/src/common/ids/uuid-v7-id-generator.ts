import type { EntityId } from "@buddy/contracts";
import { Injectable } from "@nestjs/common";
import { v7 } from "uuid";

import { IdGenerator } from "./id-generator";

/** {@link IdGenerator} adapter generating time-ordered UUID v7 identifiers. */
@Injectable()
export class UuidV7IdGenerator extends IdGenerator {
    public generate(): EntityId {
        return v7();
    }
}
