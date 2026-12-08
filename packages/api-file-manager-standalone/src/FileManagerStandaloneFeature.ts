import { type Container } from "@webiny/feature/api";
import { createFeature } from "@webiny/feature/api";
import { ReadFileMetadataFeature } from "@webiny/api-file-manager/features/upload/ReadFileMetadata/feature.js";
import { WriteFileMetadataFeature } from "@webiny/api-file-manager/features/upload/WriteFileMetadata/feature.js";
import { createLocalAssetDeliveryFeature } from "~/assetDelivery/feature.js";
import { StandaloneGraphQLSchema } from "~/graphql/StandaloneGraphQLSchema.js";
import { FileManagerStandaloneConfigFeature } from "~/features/FileManagerStandaloneConfig/feature.js";
import { UploadSingleFileRouteFeature } from "~/routes/UploadSingleFileRoute/feature.js";
import { UploadPartRouteFeature } from "~/routes/UploadPartRoute/feature.js";
import { UploadFileFeature } from "~/features/UploadFile/feature.js";
import { UploadPartFeature } from "~/features/UploadPart/feature.js";
import { CleanupStaleMultipartUploadsFeature } from "~/features/CleanupStaleMultipartUploads/feature.js";
import { DeleteFileFromStorageFeature } from "~/features/DeleteFileFromStorage/feature.js";
import { ExtractMetadataFeature } from "~/features/ExtractMetadata/feature.js";
import { FlushCacheFeature } from "~/features/FlushCache/feature.js";
import { GetFileContentsByIdFeature } from "~/features/GetFileContentsById/feature.js";
import { GetFileContentsByKeyFeature } from "~/features/GetFileContentsByKey/feature.js";
import { FileContentsStorageFeature } from "~/features/FileContentsStorage/feature.js";
import { GetUploadPayloadFeature } from "~/features/GetUploadPayload/feature.js";
import { CreateMultiPartUploadFeature } from "~/features/CreateMultiPartUpload/feature.js";
import { CompleteMultiPartUploadFeature } from "~/features/CompleteMultiPartUpload/feature.js";
import type { FileManagerStandaloneConfig } from "~/features/FileManagerStandaloneConfig/abstractions.js";

export const FileManagerStandaloneFeature = createFeature({
    name: "FileManagerServer",
    register(container: Container, config: FileManagerStandaloneConfig.Interface) {
        // The standalone API handler reads these from env when the server starts.
        FileManagerStandaloneConfigFeature.register(container, config);

        /*
         * Where the files are kept is not this feature's choice: it resolves `ObjectStorage`, which a
         * provider registers (`@webiny/api-object-storage-disk` or `@webiny/api-object-storage-s3`).
         */

        /*
         * In-process asset-delivery implementations (LocalAssetResolver/OutputStrategy/SharpTransform)
         * override the null delivery registered by AssetDeliveryFeature in FileManagerAppFeature — the
         * same seam FileManagerS3Feature uses with createS3AssetDeliveryFeature. Without this the domain
         * AssetDeliveryRoute resolves the null impls and serves nothing.
         */
        createLocalAssetDeliveryFeature().register(container);

        // Metadata reader (FileManager/Upload/MetadataReader) — the generic domain impl backed by the
        // GlobalKeyValueStore. Required by the server's ExtractMetadata task + GetFileContentsById use
        // cases; without it createFile fails with "No registration found for FileManager/Upload/MetadataReader".
        ReadFileMetadataFeature.register(container);

        /*
         * Metadata writer — the generic domain WriteMetadataAfterCreate/BatchCreate event handlers write
         * the asset metadata (id/tenant/size/contentType/bucketKey) to the GlobalKeyValueStore on file
         * create. Asset delivery (LocalAssetResolver) reads that metadata to locate the file in storage;
         * without it every delivered file 404s ("asset not found"). Mirrors S3's WriteFileMetadataFeature.
         */
        WriteFileMetadataFeature.register(container);

        FlushCacheFeature.register(container);
        DeleteFileFromStorageFeature.register(container);
        ExtractMetadataFeature.register(container);
        GetFileContentsByIdFeature.register(container);
        GetFileContentsByKeyFeature.register(container);
        FileContentsStorageFeature.register(container);
        GetUploadPayloadFeature.register(container);
        CreateMultiPartUploadFeature.register(container);
        CompleteMultiPartUploadFeature.register(container);
        CleanupStaleMultipartUploadsFeature.register(container);
        UploadFileFeature.register(container);
        UploadPartFeature.register(container);
        UploadSingleFileRouteFeature.register(container);
        UploadPartRouteFeature.register(container);

        // Upload GraphQL (getPreSignedPostPayload/getPreSignedPostPayloads + create/completeMultiPartUpload).
        // Mirrors how FileManagerS3Feature contributes its schema — same query/mutation names so the SDK
        // works unchanged; resolvers delegate to the server upload use cases registered above.
        container.register(StandaloneGraphQLSchema);
    }
});
