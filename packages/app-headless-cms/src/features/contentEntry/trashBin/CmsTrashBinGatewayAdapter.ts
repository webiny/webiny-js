import type { ITrashBinListGateway } from "@webiny/app-admin/features/trashBin/abstractions.js";
import type { ITrashBinListGatewayParams } from "@webiny/app-admin/features/trashBin/abstractions.js";
import type { ITrashBinListGatewayResult } from "@webiny/app-admin/features/trashBin/abstractions.js";
import type { ITrashBinDeleteGateway } from "@webiny/app-admin/features/trashBin/abstractions.js";
import type { ITrashBinRestoreGateway } from "@webiny/app-admin/features/trashBin/abstractions.js";
import type { ITrashBinBulkActionGateway } from "@webiny/app-admin/features/trashBin/abstractions.js";
import type { ITrashBinBulkActionParams } from "@webiny/app-admin/features/trashBin/abstractions.js";
import type { ITrashBinBulkActionResult } from "@webiny/app-admin/features/trashBin/abstractions.js";
import type { TrashBinItem } from "@webiny/app-admin/features/trashBin/abstractions.js";
import { TrashBinListGateway } from "@webiny/app-admin/features/trashBin/abstractions.js";
import { TrashBinDeleteGateway } from "@webiny/app-admin/features/trashBin/abstractions.js";
import { TrashBinRestoreGateway } from "@webiny/app-admin/features/trashBin/abstractions.js";
import { TrashBinBulkActionGateway } from "@webiny/app-admin/features/trashBin/abstractions.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import { CmsModelContext } from "~/features/contentEntry/abstractions.js";
import { ListDeletedEntriesUseCase } from "~/features/contentEntry/listDeletedEntries/abstractions.js";
import { RestoreFromTrashUseCase } from "~/features/contentEntry/restoreFromTrash/abstractions.js";
import { PermanentlyDeleteEntryUseCase } from "~/features/contentEntry/permanentlyDeleteEntry/abstractions.js";
import { BulkActionUseCase } from "~/features/contentEntry/bulkAction/abstractions.js";
import { CmsTrashBinItemMapper } from "./abstractions.js";
import { type ICmsTrashBinItemMapper } from "./abstractions.js";

/*
 * These adapters implement app-admin's trash bin gateways for content entries. A gateway throws
 * `GatewayError`, so a failed CMS `Result`'s error is thrown as one, keeping its code, message
 * and data.
 */

class CmsTrashBinListGatewayAdapterImpl implements ITrashBinListGateway {
    constructor(
        private listDeletedEntriesUseCase: ListDeletedEntriesUseCase.Interface,
        private itemMapper: ICmsTrashBinItemMapper,
        private modelAccessor: CmsModelContext.Interface
    ) {}

    async execute(params: ITrashBinListGatewayParams): Promise<ITrashBinListGatewayResult> {
        const model = this.modelAccessor.getModel();

        const result = await this.listDeletedEntriesUseCase.execute({
            model,
            where: params.where,
            sort: params.sort,
            limit: params.limit,
            after: params.after,
            search: params.search
        });

        if (result.isFail()) {
            throw GatewayError.from(result.error);
        }

        const { data, meta } = result.value;

        return {
            data: data.map(entry => this.itemMapper.toItem(entry)),
            meta: {
                cursor: meta.cursor,
                hasMoreItems: meta.hasMoreItems,
                totalCount: meta.totalCount
            }
        };
    }
}

export const CmsTrashBinListGatewayAdapter = TrashBinListGateway.createImplementation({
    implementation: CmsTrashBinListGatewayAdapterImpl,
    dependencies: [ListDeletedEntriesUseCase, CmsTrashBinItemMapper, CmsModelContext]
});

class CmsTrashBinDeleteGatewayAdapterImpl implements ITrashBinDeleteGateway {
    constructor(
        private permanentlyDeleteUseCase: PermanentlyDeleteEntryUseCase.Interface,
        private modelAccessor: CmsModelContext.Interface
    ) {}

    async execute(id: string): Promise<boolean> {
        const model = this.modelAccessor.getModel();
        const result = await this.permanentlyDeleteUseCase.execute({ model, id });
        if (result.isFail()) {
            // A dismissed confirmation (workflows' review warning) stops the delete quietly.
            if (result.error.is("Cms/Entry/ActionCancelled")) {
                return false;
            }
            throw GatewayError.from(result.error);
        }
        return true;
    }
}

export const CmsTrashBinDeleteGatewayAdapter = TrashBinDeleteGateway.createImplementation({
    implementation: CmsTrashBinDeleteGatewayAdapterImpl,
    dependencies: [PermanentlyDeleteEntryUseCase, CmsModelContext]
});

class CmsTrashBinRestoreGatewayAdapterImpl implements ITrashBinRestoreGateway {
    constructor(
        private restoreFromTrashUseCase: RestoreFromTrashUseCase.Interface,
        private itemMapper: ICmsTrashBinItemMapper,
        private modelAccessor: CmsModelContext.Interface
    ) {}

    async execute(id: string): Promise<TrashBinItem> {
        const model = this.modelAccessor.getModel();
        const result = await this.restoreFromTrashUseCase.execute({ model, id });
        if (result.isFail()) {
            throw GatewayError.from(result.error);
        }
        return this.itemMapper.toItem(result.value);
    }
}

export const CmsTrashBinRestoreGatewayAdapter = TrashBinRestoreGateway.createImplementation({
    implementation: CmsTrashBinRestoreGatewayAdapterImpl,
    dependencies: [RestoreFromTrashUseCase, CmsTrashBinItemMapper, CmsModelContext]
});

class CmsTrashBinBulkActionGatewayAdapterImpl implements ITrashBinBulkActionGateway {
    constructor(
        private bulkActionUseCase: BulkActionUseCase.Interface,
        private modelAccessor: CmsModelContext.Interface
    ) {}

    async execute(params: ITrashBinBulkActionParams): Promise<ITrashBinBulkActionResult> {
        const model = this.modelAccessor.getModel();

        const result = await this.bulkActionUseCase.execute({
            model,
            action: params.action,
            where: params.where,
            search: params.search
        });

        if (result.isFail()) {
            throw GatewayError.from(result.error);
        }

        return result.value;
    }
}

export const CmsTrashBinBulkActionGatewayAdapter = TrashBinBulkActionGateway.createImplementation({
    implementation: CmsTrashBinBulkActionGatewayAdapterImpl,
    dependencies: [BulkActionUseCase, CmsModelContext]
});
