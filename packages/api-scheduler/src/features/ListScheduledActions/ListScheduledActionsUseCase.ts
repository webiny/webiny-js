import { Result } from "@webiny/feature/api";
import { ListLatestEntriesUseCase } from "@webiny/api-headless-cms/features/contentEntry/ListEntries/abstractions.js";
import { IListScheduledActionsParams } from "./abstractions.js";
import { IListScheduledActionsResponse } from "./abstractions.js";
import { ListScheduledActionsUseCase as UseCaseAbstraction } from "./abstractions.js";
import type { IScheduledActionEntryValues } from "~/shared/abstractions.js";
import { ScheduledActionModelProvider } from "~/shared/abstractions.js";
import { NotAuthorizedError } from "~/domain/errors.js";
import { ScheduledActionPersistenceError } from "~/domain/errors.js";
import { CmsSortMapper } from "@webiny/api-headless-cms";
import { CmsWhereMapper } from "@webiny/api-headless-cms";
import type { GenericRecord } from "@webiny/api/types.js";
import { SchedulerPermissionsResolver } from "~/features/permissions/abstractions.js";
import { IdentityContext } from "@webiny/api-core/exports/api/security.js";
import { ScheduledActionMapper } from "~/domain/ScheduledActionMapper.js";

class ListScheduledActionsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private listEntriesUseCase: ListLatestEntriesUseCase.Interface,
        private modelProvider: ScheduledActionModelProvider.Interface,
        private cmsWhereMapper: CmsWhereMapper.Interface,
        private cmsSortMapper: CmsSortMapper.Interface,
        private permissionsResolver: SchedulerPermissionsResolver.Interface,
        private identityContext: IdentityContext.Interface
    ) {}

    async execute<T extends GenericRecord>(
        params: IListScheduledActionsParams
    ): Promise<Result<IListScheduledActionsResponse<T>, UseCaseAbstraction.Error>> {
        const exactNamespace = params.where?.namespace;
        const namespace = exactNamespace || params.where?.namespace_startsWith;
        const permissions = this.permissionsResolver.forNamespace(namespace);
        // Security: a prefix covers many namespaces, so the app must check all of them.
        const permissionsParams = {
            namespace: namespace || "",
            startsWith: !exactNamespace
        };

        if (!(await permissions.canRead(permissionsParams))) {
            return Result.fail(new NotAuthorizedError());
        }

        const ownRecordsOnly = await permissions.onlyOwnRecords(permissionsParams);

        const { where: initialWhere, sort: sortInput, limit, after } = params;
        const model = await this.modelProvider.get();

        const where = this.cmsWhereMapper.map({
            input: initialWhere || {},
            fields: model.fields
        });

        if (ownRecordsOnly) {
            const identity = this.identityContext.getIdentity();
            where!.createdBy = identity.id;
        }

        const sort = this.cmsSortMapper.map({
            input: sortInput,
            fields: model.fields
        });
        const listResult = await this.listEntriesUseCase.execute<IScheduledActionEntryValues<T>>(
            model,
            {
                where,
                sort,
                limit,
                after
            }
        );

        if (listResult.isFail()) {
            return Result.fail(new ScheduledActionPersistenceError(listResult.error));
        }

        const { entries, meta } = listResult.value;

        return Result.ok({
            items: ScheduledActionMapper.toActions<T>(entries),
            meta
        });
    }
}

export const ListScheduledActionsUseCase = UseCaseAbstraction.createImplementation({
    implementation: ListScheduledActionsUseCaseImpl,
    dependencies: [
        ListLatestEntriesUseCase,
        ScheduledActionModelProvider,
        CmsWhereMapper,
        CmsSortMapper,
        SchedulerPermissionsResolver,
        IdentityContext
    ]
});
