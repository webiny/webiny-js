import { vi } from "vitest";
import { Container } from "@webiny/di";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { NullLogger } from "@webiny/api-core/features/logger/index.js";
import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { WcpContext } from "@webiny/api-core/features/wcp/WcpContext/index.js";
import { CmsWhereMapper } from "@webiny/api-headless-cms";
import { CreateEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/CreateEntry/index.js";
import { DeleteEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/DeleteEntry/index.js";
import { GetEntryByIdUseCase } from "@webiny/api-headless-cms/features/contentEntry/GetEntryById/index.js";
import { GetLatestRevisionByEntryIdIncludingDeletedUseCase } from "@webiny/api-headless-cms/features/contentEntry/GetLatestRevisionByEntryId/index.js";
import { ListLatestEntriesUseCase } from "@webiny/api-headless-cms/features/contentEntry/ListEntries/index.js";
import { UpdateEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/UpdateEntry/index.js";
import { GetModelUseCase } from "@webiny/api-headless-cms/features/contentModel/GetModel/index.js";
import { Extension } from "~/api/Extension.js";

/**
 * The abstractions the activity log may treat as always present: the logger, the identity and the
 * licence from api-core, and the CMS use cases from api-headless-cms. The activity log records CMS
 * writes, so a project without the CMS has nothing for it to do.
 *
 * Background tasks are deliberately absent. A project without them is the configuration in which
 * a required dependency on `TaskService` would fail every delete.
 */
export const PLATFORM_DEPENDENCIES = [
    "Logger",
    "IdentityContext",
    "GetModelUseCase",
    "CmsWhereMapper",
    "CreateEntryUseCase",
    "GetEntryByIdUseCase",
    "GetLatestRevisionByEntryIdIncludingDeletedUseCase",
    "ListLatestEntriesUseCase",
    "UpdateEntryUseCase",
    "DeleteEntryUseCase"
];

/** A container with only the platform dependencies, and the activity log's extension on top. */
export const minimalContainer = (options: { licensed?: boolean } = {}): Container => {
    const container = new Container();
    const execute = vi.fn();

    container.registerInstance(Logger, new NullLogger());
    container.registerInstance(IdentityContext, {
        getIdentity: () => ({ id: "u-1", type: "admin", displayName: "Ada" })
    } as never);
    container.registerInstance(WcpContext, {
        canUseActivityLog: () => options.licensed !== false
    } as never);
    container.registerInstance(GetModelUseCase, { execute } as never);
    container.registerInstance(CmsWhereMapper, { map: vi.fn() } as never);
    container.registerInstance(CreateEntryUseCase, { execute } as never);
    container.registerInstance(GetEntryByIdUseCase, { execute } as never);
    container.registerInstance(GetLatestRevisionByEntryIdIncludingDeletedUseCase, {
        execute
    } as never);
    container.registerInstance(ListLatestEntriesUseCase, { execute } as never);
    container.registerInstance(UpdateEntryUseCase, { execute } as never);
    container.registerInstance(DeleteEntryUseCase, { execute } as never);

    Extension.register(container);

    return container;
};
