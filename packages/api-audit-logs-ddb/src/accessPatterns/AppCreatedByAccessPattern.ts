import type { IAuditLog } from "@webiny/api-audit-logs/storage/types.js";
import { BaseAccessPattern } from "~/accessPatterns/BaseAccessPattern.js";
import type { IAccessPatternCreateKeysResult } from "~/abstractions/AccessPattern.js";
import type { IAccessPatternHandles } from "~/abstractions/AccessPattern.js";
import type { IAccessPatternListResult } from "~/abstractions/AccessPattern.js";
import type { IStorageListByAppCreatedByParams } from "@webiny/api-audit-logs/storage/abstractions/Storage.js";

interface ICreatePartitionKeyParams {
    tenant: string;
    app: string;
    createdBy: string;
}

const createPartitionKey = (params: ICreatePartitionKeyParams) => {
    return `T#${params.tenant}#AUDIT_LOG#APP#${params.app}#CREATEDBY#${params.createdBy}`;
};

export class AppCreatedByAccessPattern<
    T extends IStorageListByAppCreatedByParams = IStorageListByAppCreatedByParams
> extends BaseAccessPattern<T> {
    public override handles(): IAccessPatternHandles {
        return {
            mustInclude: ["app", "createdBy"],
            mustNotInclude: ["action", "entityId", "entity"]
        };
    }

    public async list(params: T): Promise<IAccessPatternListResult> {
        const options = this.createOptions(params);

        const result = await this.query({
            partitionKey: createPartitionKey(params),
            options
        });
        return this.populateResult(result);
    }

    public createKeys(item: IAuditLog): IAccessPatternCreateKeysResult {
        const time = item.createdOn.getTime();

        return {
            partitionKey: createPartitionKey({
                ...item,
                createdBy: item.createdBy.id
            }),
            sortKey: time
        };
    }
}
