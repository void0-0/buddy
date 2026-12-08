import { settingsScopeParamsSchema } from "@buddy/contracts";

import { createArkDto } from "../../../../../common/http/create-ark-dto";

export class SettingsScopeParamsDto extends createArkDto(settingsScopeParamsSchema) {}
