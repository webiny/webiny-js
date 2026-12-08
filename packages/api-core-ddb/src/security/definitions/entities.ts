import { createStandardEntity } from "@webiny/db-dynamodb";
import { standardEntityAttributes } from "@webiny/db-dynamodb";
import type { StorageApiKey } from "@webiny/api-core/types/security.js";
import type { StorageRole } from "@webiny/api-core/types/security.js";
import type { StorageTeam } from "@webiny/api-core/types/security.js";
import type { Table } from "@webiny/db-dynamodb/toolbox.js";
import { ENTITIES } from "../types.js";
import type { IApiKeyEntity } from "~/security/definitions/types.js";
import type { IRoleEntity } from "~/security/definitions/types.js";
import type { ITeamEntity } from "~/security/definitions/types.js";

export const createRoleEntity = (table: Table<string, string, string>): IRoleEntity => {
    return createStandardEntity<StorageRole>({
        name: ENTITIES.ROLE,
        table
    });
};

export const createTeamEntity = (table: Table<string, string, string>): ITeamEntity => {
    return createStandardEntity<StorageTeam>({
        name: ENTITIES.TEAM,
        table,
        attributes: {
            ...standardEntityAttributes
        }
    });
};

export const createApiKeyEntity = (table: Table<string, string, string>): IApiKeyEntity => {
    return createStandardEntity<StorageApiKey>({
        name: ENTITIES.API_KEY,
        table,
        attributes: {
            ...standardEntityAttributes
        }
    });
};
