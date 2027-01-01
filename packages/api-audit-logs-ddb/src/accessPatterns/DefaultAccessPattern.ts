import type { IAuditLog } from "@webiny/api-audit-logs/storage/types.js";
import type { IStorageListDefaultParams } from "@webiny/api-audit-logs/storage/abstractions/Storage.js";
import { BaseAccessPattern } from "./BaseAccessPattern.js";
import type {
    IAccessPatternCreateKeysResult,
    IAccessPatternHandles,
    IAccessPatternListResult
} from "~/abstractions/AccessPattern.js";
import type { AuditLogsEntity } from "~/entity.js";
import { AuditLogsPartitionKey } from "~/domain/AuditLogsPartitionKey.js";

export interface IDefaultAccessPatternParams {
    entity: AuditLogsEntity;
}

export class DefaultAccessPattern<
    T extends IStorageListDefaultParams = IStorageListDefaultParams
> extends BaseAccessPattern<T> {
    public constructor(params: IDefaultAccessPatternParams) {
        super({
            index: undefined,
            entity: params.entity
        });
    }

    public override handles(): IAccessPatternHandles {
        return {
            mustInclude: [],
            mustNotInclude: []
        };
    }

    public override canHandle(): boolean {
        return false;
    }

    public async list(params: T): Promise<IAccessPatternListResult> {
        const options = this.createOptions(params);

        return await this.query({
            partitionKey: AuditLogsPartitionKey.from(params.tenant).toString(),
            options
        });
    }

    public createKeys(item: IAuditLog): IAccessPatternCreateKeysResult {
        return {
            partitionKey: AuditLogsPartitionKey.from(item.tenant).toString(),
            sortKey: `${item.id}`
        };
    }
}
