import type { ApiCoreContext } from "@webiny/api-core/types/core.js";
import { UpdateFileUseCase } from "@webiny/api-file-manager/features/file/UpdateFile/index.js";
import { DeleteFileUseCase } from "@webiny/api-file-manager/features/file/DeleteFile/index.js";
import { WebsocketsListConnectionsUseCase } from "@webiny/api-websockets/exports/api.js";
import { WebsocketsSendToConnectionsUseCase } from "@webiny/api-websockets/exports/api.js";
import { ConnectionRegistry } from "@webiny/api-websockets/features/ConnectionRegistry/abstractions.js";
import type { GuardDutyEvent } from "./types.js";
import { FileObjectKey } from "@webiny/api-file-manager/domain/file/FileObjectKey.js";
import { GetFileUseCase } from "@webiny/api-file-manager/features/file/GetFile/index.js";
import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/abstractions.js";

export const processThreatScanResult = async (
    context: ApiCoreContext,
    eventDetail: GuardDutyEvent,
    tenant: string | null
) => {
    const listConnections = context.container.resolve(WebsocketsListConnectionsUseCase);
    const sendToConnections = context.container.resolve(WebsocketsSendToConnectionsUseCase);
    const getFile = context.container.resolve(GetFileUseCase);
    const updateFile = context.container.resolve(UpdateFileUseCase);
    const deleteFile = context.container.resolve(DeleteFileUseCase);

    await context.container.resolve(IdentityContext).withoutAuthorization(async () => {
        const scanStatus = eventDetail.scanResultDetails.scanResultStatus;
        const s3Object = eventDetail.s3ObjectDetails;

        const fileId = FileObjectKey.from(s3Object.objectKey).id();
        const fileResult = await getFile.execute(fileId);

        if (fileResult.isFail()) {
            return;
        }

        const file = fileResult.value;

        // Only the file's own tenant hears about it: the handler made it the current tenant, and the
        // list is scoped to the current tenant. Without a tenant, nobody does.
        let allConnections: ConnectionRegistry.Data[] = [];
        if (tenant) {
            const connectionsResult = await listConnections.execute();
            if (connectionsResult.isOk()) {
                allConnections = connectionsResult.value;
            }
        }

        if (scanStatus === "NO_THREATS_FOUND") {
            const newTags = file.tags.filter(tag => tag !== "threatScanInProgress");
            await updateFile.execute({
                id: file.id,
                tags: newTags
            });

            await sendToConnections.execute(allConnections, {
                action: "fm.threatScan.noThreatFound",
                data: {
                    id: file.id,
                    tags: newTags
                }
            });

            return;
        }

        if (scanStatus === "THREATS_FOUND") {
            // Delete the infected file.
            await deleteFile.execute(file.id);

            await sendToConnections.execute(allConnections, {
                action: "fm.threatScan.threatDetected",
                data: {
                    id: file.id,
                    name: file.name
                }
            });

            return;
        }

        // For all other outcomes, we delete the file, until better logic is implemented.
        await deleteFile.execute(file.id);

        await sendToConnections.execute(allConnections, {
            action: "fm.threatScan.unsupported",
            data: {
                id: file.id,
                name: file.name
            }
        });
    });
};
