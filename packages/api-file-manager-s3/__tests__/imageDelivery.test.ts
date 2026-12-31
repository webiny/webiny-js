import { vi } from "vitest";
import type { S3 } from "@webiny/aws-sdk/client-s3/index.js";
import { S3Client } from "~/assetDelivery/abstractions.js";
import { createS3AssetDeliveryFeature } from "~/assetDelivery/feature.js";
import { describeImageDeliveryContract } from "../../api-file-manager-standalone/__tests__/contracts/imageDeliveryContract.js";

const objects = new Map<string, Buffer>();

const s3 = {
    getObject: async ({ Key }: { Key: string }) => {
        const contents = objects.get(Key);
        if (!contents) {
            throw new Error("NoSuchKey");
        }
        return { Body: { transformToByteArray: async () => contents } };
    },
    putObject: async ({ Key, Body }: { Key: string; Body: Buffer }) => {
        objects.set(Key, Body);
    }
} as unknown as S3;

describeImageDeliveryContract({
    name: "S3",
    setup: async () => {
        objects.clear();
        vi.stubEnv("WEBINY_FUNCTION_TYPE", "asset-delivery");
        vi.stubEnv("S3_BUCKET", "fm-bucket");
    },
    cleanup: async () => {
        vi.unstubAllEnvs();
    },
    put: async (key, contents) => {
        objects.set(key, contents);
    },
    register: container => {
        createS3AssetDeliveryFeature().register(container);
        container.registerInstance(S3Client, s3);
    }
});
