import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Result } from "@webiny/feature/api";
import type { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/index.js";
import type { File } from "~/domain/file/types.js";
import { Asset } from "~/delivery/AssetDelivery/Asset.js";
import { FileDeliveryMetadata } from "~/domain/file/FileDeliveryMetadata.js";
import { AssetRequest } from "~/delivery/AssetDelivery/AssetRequest.js";
import type { GetFileUseCase } from "~/features/file/GetFile/index.js";
import type { IAssetAuthorizer } from "~/features/assetDelivery/abstractions.js";
import type { IAssetProcessor } from "~/features/assetDelivery/abstractions.js";
import { PrivateFilesAssetProcessor } from "~/features/assetDelivery/privateFiles/PrivateFilesAssetProcessor.js";
import { NotAuthorizedOutputStrategy } from "~/features/assetDelivery/privateFiles/NotAuthorizedOutputStrategy.js";
import { RedirectToPrivateUrlOutputStrategy } from "~/features/assetDelivery/privateFiles/RedirectToPrivateUrlOutputStrategy.js";

const PRIVATE_FILE_ID = "65a1b2c3d4e5f6a7b8c9d0e1";

const createProcessor = () => {
    const loaded: string[] = [];
    const privateFile = {
        id: PRIVATE_FILE_ID,
        accessControl: { type: "private-authenticated" }
    };

    const identityContext = {
        withoutAuthorization<T>(callback: () => Promise<T>) {
            return callback();
        }
    };
    const getFile = {
        async execute(id: string) {
            loaded.push(id);
            return Result.ok(privateFile);
        }
    };
    const authorizer: IAssetAuthorizer = {
        async authorize() {
            throw new Error("Not authorized.");
        }
    };
    const inner: IAssetProcessor = {
        async process(_request, asset) {
            return asset;
        }
    };

    const processor = new PrivateFilesAssetProcessor(
        identityContext as unknown as IdentityContext.Interface,
        getFile as unknown as GetFileUseCase.Interface,
        authorizer,
        inner
    );
    return { processor, loaded, privateFile: privateFile as unknown as File };
};

const requestFor = (key: string, isPrivate: boolean) => {
    return new AssetRequest({
        key,
        context: { url: `https://example.test/${key}`, private: isPrivate },
        options: {}
    });
};

// An asset as the resolvers build it from a File Manager file's delivery record.
const assetAt = (id: string, relativeKey: string) => {
    return new Asset({
        id,
        tenant: "root",
        key: `tenants/root/files/${relativeKey}`,
        size: 100,
        contentType: "application/pdf"
    });
};

// An asset as the resolvers build it from the delivery record a user upload writes.
const uploadedAssetAt = (id: string, relativeKey: string) => {
    const file = { id, key: relativeKey, size: 100, type: "image/png" };
    const stored = FileDeliveryMetadata.forUserUpload(file, "root").toStored();
    return new Asset({
        id: stored.id,
        tenant: stored.tenant,
        key: stored.bucketKey,
        size: stored.size,
        contentType: stored.contentType,
        userUpload: stored.userUpload
    });
};

const processPublicRequest = async (processor: IAssetProcessor, key: string, asset: Asset) => {
    asset.setOutputStrategy({ output: async () => ({ body: "", headers: {} }) } as never);
    const result = await processor.process(requestFor(key, false), asset);
    return Reflect.get(result, "outputStrategy");
};

describe("Private files and user uploads", () => {
    /*
     * The request key is what the caller typed. A key shaped like a user upload but carrying a
     * private file's id resolves to the private file, which must still be checked.
     */
    it("checks a private file requested through a user-upload-shaped key", async () => {
        const { processor, loaded } = createProcessor();
        const request = requestFor(`uploads/x/avatar/${PRIVATE_FILE_ID}/a.png`, true);
        const asset = assetAt(PRIVATE_FILE_ID, `${PRIVATE_FILE_ID}/secret.pdf`);

        const result = await processor.process(request, asset);

        expect(loaded).toEqual([PRIVATE_FILE_ID]);
        const strategy = Reflect.get(result, "outputStrategy");
        expect(strategy).toBeInstanceOf(NotAuthorizedOutputStrategy);
    });

    it("redirects that request to the private URL when it came in on the public one", async () => {
        const { processor } = createProcessor();
        const request = requestFor(`uploads/x/avatar/${PRIVATE_FILE_ID}/a.png`, false);
        const asset = assetAt(PRIVATE_FILE_ID, `${PRIVATE_FILE_ID}/secret.pdf`);

        const result = await processor.process(request, asset);

        const strategy = Reflect.get(result, "outputStrategy");
        expect(strategy).toBeInstanceOf(RedirectToPrivateUrlOutputStrategy);
    });

    it("serves a real user upload without a File Manager lookup", async () => {
        const { processor, loaded } = createProcessor();
        const key = "uploads/0123456789abcdef/avatar/abc123/me.png";

        const strategy = await processPublicRequest(processor, key, uploadedAssetAt("abc123", key));

        expect(loaded).toEqual([]);
        expect(strategy).not.toBeInstanceOf(NotAuthorizedOutputStrategy);
        expect(strategy).not.toBeInstanceOf(RedirectToPrivateUrlOutputStrategy);
    });

    /*
     * Only the record's flag skips the lookup, never the key's shape. A record without the flag,
     * like every one written before user uploads, is a File Manager file's and is checked.
     */
    it("checks a file stored at an upload-shaped key when its record has no flag", async () => {
        const { processor, loaded } = createProcessor();
        const key = `uploads/0123456789abcdef/avatar/${PRIVATE_FILE_ID}/me.png`;

        const strategy = await processPublicRequest(processor, key, assetAt(PRIVATE_FILE_ID, key));

        expect(loaded).toEqual([PRIVATE_FILE_ID]);
        expect(strategy).toBeInstanceOf(RedirectToPrivateUrlOutputStrategy);
    });
});
