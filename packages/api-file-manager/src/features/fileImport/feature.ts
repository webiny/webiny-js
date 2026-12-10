import { createFeature } from "@webiny/feature/api";
import { DnsHostResolver } from "./download/DnsHostResolver.js";
import { NodeHttpsTransport } from "./download/NodeHttpsTransport.js";
import { HttpsRemoteFileDownloader } from "./download/HttpsRemoteFileDownloader.js";
import { BackgroundTaskFileImportRepository } from "./repository/BackgroundTaskFileImportRepository.js";
import { ImportFileFromUrlTaskDefinition } from "./task/ImportFileFromUrlTaskDefinition.js";
import { ImportFileFromUrlFeature } from "./importFileFromUrl/feature.js";
import { GetFileImportFeature } from "./getFileImport/feature.js";
import { ImportFileFromUrlTool } from "./tools/ImportFileFromUrlTool.js";
import { GetFileImportTool } from "./tools/GetFileImportTool.js";

/**
 * Importing a file from a public URL: a background task downloads it (public addresses only, with
 * a size and time limit) and stores it as the user who asked. `importFileFromUrl` and
 * `getFileImport` offer it to AI agents, in the Admin assistant and over MCP.
 */
export const FileImportFeature = createFeature({
    name: "FileManager/FileImport",
    register(container) {
        container.register(DnsHostResolver).inSingletonScope();
        container.register(NodeHttpsTransport).inSingletonScope();
        container.register(HttpsRemoteFileDownloader);

        container.register(BackgroundTaskFileImportRepository).inSingletonScope();
        container.register(ImportFileFromUrlTaskDefinition);

        ImportFileFromUrlFeature.register(container);
        GetFileImportFeature.register(container);

        container.register(ImportFileFromUrlTool);
        container.register(GetFileImportTool);
    }
});
