import { settingKeySchema, settingValueSchemas } from "@buddy/contracts";
import type { SettingScope, SettingValues } from "@buddy/contracts";
import { arePropertiesDefined } from "@recursyve/nice-ts-utils";
import { type } from "arktype";

import { parseJsonColumn } from "../../../../../../common/persistence/parse-json-column";
import { UnableToTransformToDomainException } from "../../../../../../common/persistence/unable-to-transform-to-domain.exception";
import { SettingsLayer } from "../../../domain/settings-layer.domain";
import type { SequelizeSetting } from "../models/setting.model";

/**
 * Builds the layer of `scope` from its rows. Each key must be a known setting key and each JSON value must match the
 * schema of its key, or {@link UnableToTransformToDomainException} is thrown.
 */
export function sequelizeToSettingsLayerDomain(scope: SettingScope, rows: readonly SequelizeSetting[]): SettingsLayer {
    let values: SettingValues = {};
    for (const row of rows) {
        if (!arePropertiesDefined(row, "key", "scope") || row.scope !== scope) {
            throw new UnableToTransformToDomainException(`A settings row does not belong to the ${scope} layer`);
        }

        const key = settingKeySchema(row.key);
        if (key instanceof type.errors) {
            throw new UnableToTransformToDomainException(`Unknown setting key ${row.key} in the ${scope} layer`);
        }

        values = { ...values, [key]: parseJsonColumn(settingValueSchemas[key], row.value, `settings.value (${key})`) };
    }
    return SettingsLayer.of(scope, values);
}
