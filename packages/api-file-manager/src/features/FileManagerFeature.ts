import { createFeature } from "@webiny/feature/api";
import { CreateFileFeature } from "~/features/file/CreateFile/feature.js";
import { StoreFileFeature } from "~/features/file/StoreFile/feature.js";
import { CreateFilesInBatchFeature } from "~/features/file/CreateFilesInBatch/feature.js";
import { DeleteFileFeature } from "~/features/file/DeleteFile/feature.js";
import { GetFileFeature } from "~/features/file/GetFile/feature.js";
import { ListFilesFeature } from "~/features/file/ListFiles/feature.js";
import { ListTagsFeature } from "~/features/file/ListTags/feature.js";
import { UpdateFileFeature } from "~/features/file/UpdateFile/feature.js";
import { SettingsInstallerFeature } from "~/features/settings/SettingsInstaller/feature.js";
import { DefaultSrcPrefixFeature } from "~/features/settings/DefaultSrcPrefix/feature.js";
import { GetSettingsFeature } from "~/features/settings/GetSettings/feature.js";
import { UpdateSettingsFeature } from "~/features/settings/UpdateSettings/feature.js";
import { ListImagesByTagToolFeature } from "~/features/file/ListImagesByTagTool/feature.js";
import { FileUrlGeneratorFeature } from "~/features/file/FileUrlGenerator/feature.js";
import { GetFileByUrlFeature } from "~/features/file/GetFileByUrl/feature.js";
import { FileManagerAiToolsFeature } from "~/features/ai/feature.js";
import { PendingUploadsFeature } from "~/features/pendingUpload/feature.js";
import { CreateFileUploadFeature } from "~/features/fileUpload/CreateFileUpload/feature.js";
import { CompleteFileUploadFeature } from "~/features/fileUpload/CompleteFileUpload/feature.js";
import { FileImportFeature } from "~/features/fileImport/feature.js";
import { UserUploadFeature } from "~/features/userUpload/feature.js";
import { AvatarUploadFeature } from "~/features/userUpload/Avatar/feature.js";
import { FmGraphQLSchema } from "~/graphql/FmGraphQLSchema.js";

export const FileManagerFeature = createFeature({
    name: "FileManager",
    register(container) {
        CreateFileFeature.register(container);
        StoreFileFeature.register(container);
        CreateFilesInBatchFeature.register(container);
        UpdateFileFeature.register(container);
        DeleteFileFeature.register(container);
        GetFileFeature.register(container);
        ListFilesFeature.register(container);
        ListTagsFeature.register(container);
        SettingsInstallerFeature.register(container);
        DefaultSrcPrefixFeature.register(container);
        GetSettingsFeature.register(container);
        UpdateSettingsFeature.register(container);
        ListImagesByTagToolFeature.register(container);
        FileUrlGeneratorFeature.register(container);
        GetFileByUrlFeature.register(container);
        UserUploadFeature.register(container);
        AvatarUploadFeature.register(container);

        // Uploads a client sends straight to storage, and URL imports, for AI agents.
        PendingUploadsFeature.register(container);
        CreateFileUploadFeature.register(container);
        CompleteFileUploadFeature.register(container);
        FileImportFeature.register(container);
        FileManagerAiToolsFeature.register(container);

        /* GraphQL schema factory. */
        container.register(FmGraphQLSchema);
    }
});
