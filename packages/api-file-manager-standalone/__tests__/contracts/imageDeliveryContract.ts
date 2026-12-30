import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import sharp from "sharp";
import { Container } from "@webiny/feature/api";
import { Result } from "@webiny/feature/api";
import { HttpFeature } from "@webiny/api-kernel-core";
import { HttpRouter } from "@webiny/api-kernel-core";
import { HttpStreamBody } from "@webiny/api-kernel-core";
import { RequestContainer } from "@webiny/api-kernel-core";
import type { IHttpResponse } from "@webiny/api-kernel-core";
import { FeatureFlags } from "@webiny/api-core/features/featureFlags/abstractions.js";
import { GlobalKeyValueStore } from "@webiny/api-core/features/keyValueStore/index.js";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { NullLogger } from "@webiny/api-core/features/logger/index.js";
import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { TenancyFeature } from "@webiny/api-core/features/tenancy/TenancyFeature.js";
import { TenantContext } from "@webiny/api-core/features/tenancy/TenantContext/index.js";
import { SingleContainerTenantScopes } from "@webiny/api-core/features/tenancy/TenantScopes/SingleContainerTenantScopes.js";
import { TenantStorages } from "@webiny/api-core/features/tenancy/TenantStorages/TenantStorages.js";
import type { Tenant } from "@webiny/api-core/types/tenancy.js";
import type { TenancyStorageOperations } from "@webiny/api-core/types/tenancy.js";
import { AssetDeliveryRouteDefinition } from "@webiny/api-file-manager/delivery/AssetDeliveryRoute.js";
import { FileDeliveryMetadata } from "@webiny/api-file-manager/domain/file/FileDeliveryMetadata.js";
import { AssetDeliveryFeature } from "@webiny/api-file-manager/features/assetDelivery/feature.js";
import { GetFileUseCase } from "@webiny/api-file-manager/features/file/GetFile/index.js";
import { FmPermissions } from "@webiny/api-file-manager/features/shared/abstractions.js";

export interface ImageDeliveryBackend {
    name: string;
    setup(): Promise<void>;
    cleanup(): Promise<void>;
    put(key: string, contents: Buffer): Promise<void>;
    register(container: Container): void;
}

const FILE_ID = "6abf7a4ba0bdfd0002220a72";
const ORIGIN = "https://www.example.com";
const YEAR = 86400 * 365;

const ACCEPTS_AVIF = "image/avif,image/webp,image/apng,*/*;q=0.8";
const ACCEPTS_WEBP = "image/webp,*/*;q=0.8";
const ACCEPTS_NEITHER = "image/png,*/*;q=0.8";

const root: Tenant = {
    id: "root",
    name: "root",
    parent: null,
    isInstalled: true,
    createdOn: "2026-01-01T00:00:00Z",
    savedOn: "2026-01-01T00:00:00Z",
    description: "",
    settings: {},
    tags: [],
    status: "enabled"
};

const tenancyStorageOperations = {
    getTenantsByIds: async () => [root]
} as unknown as TenancyStorageOperations;

const createJpeg = () => {
    return sharp({ create: { width: 400, height: 200, channels: 3, background: "#3574f0" } })
        .jpeg()
        .toBuffer();
};

const createDamagedJpeg = async () => {
    const jpeg = await createJpeg();
    return Buffer.concat([jpeg.subarray(0, 20), Buffer.alloc(500, 7)]);
};

const createAnimatedWebp = async () => {
    const frames: Buffer[] = [];
    for (const background of ["#ff0000", "#00ff00", "#0000ff"]) {
        const frame = await sharp({ create: { width: 200, height: 100, channels: 3, background } })
            .png()
            .toBuffer();
        frames.push(frame);
    }
    return sharp(frames, { join: { animated: true } })
        .webp()
        .toBuffer();
};

const readBody = async (response: IHttpResponse): Promise<Buffer> => {
    if (!HttpStreamBody.is(response.body)) {
        return response.body;
    }
    const chunks: Uint8Array[] = [];
    for await (const chunk of response.body.source) {
        chunks.push(Buffer.from(chunk));
    }
    return Buffer.concat(chunks);
};

/*
 * Image delivery from the HTTP request to the HTTP response: the real routes, request resolvers,
 * processors and CORS headers, with only the file's records and its storage provided.
 */
export const describeImageDeliveryContract = (backend: ImageDeliveryBackend): void => {
    describe.each([
        { endpoint: "/files", visibility: "public" },
        { endpoint: "/private", visibility: "private" }
    ])(`image delivery: ${backend.name}, $endpoint`, ({ endpoint, visibility }) => {
        const warn = vi.fn();
        let container: Container;
        let filename: string;

        beforeEach(async () => {
            warn.mockReset();
            await backend.setup();

            container = new Container();
            container.registerInstance(RequestContainer, container);
            const logger = Object.assign(new NullLogger(), { warn });
            container.registerInstance(Logger, logger);

            TenancyFeature.register(container, tenancyStorageOperations);
            container.resolve(TenantContext).setTenant(root);
            container.register(TenantStorages).inSingletonScope();
            container.register(SingleContainerTenantScopes).inSingletonScope();

            container.registerInstance(FeatureFlags, {
                get: () => ({ isEnabled: () => true })
            } as unknown as FeatureFlags.Interface);
            container.registerInstance(IdentityContext, {
                getIdentity: () => ({ isAnonymous: () => false }),
                withoutAuthorization: (cb: () => unknown) => cb()
            } as unknown as IdentityContext.Interface);
            container.registerInstance(FmPermissions, {
                canRead: async () => true
            } as unknown as FmPermissions.Interface);

            HttpFeature.register(container);
            container.register(AssetDeliveryRouteDefinition);
            AssetDeliveryFeature.register(container);
            backend.register(container);

            return () => backend.cleanup();
        });

        const store = async (name: string, contentType: string, contents: Buffer) => {
            filename = name;
            const key = `${FILE_ID}/${name}`;
            const file = { id: FILE_ID, key, size: contents.length, type: contentType };
            const metadata = FileDeliveryMetadata.for(file, root.id).toStored();
            await backend.put(metadata.bucketKey, contents);

            container.registerInstance(GlobalKeyValueStore, {
                get: async () => Result.ok(metadata)
            } as unknown as GlobalKeyValueStore.Interface);

            const type = visibility === "private" ? "private-authenticated" : "public";
            container.registerInstance(GetFileUseCase, {
                execute: async () => Result.ok({ ...file, accessControl: { type } })
            } as unknown as GetFileUseCase.Interface);
        };

        const request = (query: Record<string, string>, headers: Record<string, string>) => {
            return container.resolve(HttpRouter).route({
                method: "GET",
                path: `${endpoint}/${FILE_ID}/${filename}`,
                headers: { origin: ORIGIN, ...headers },
                query,
                pathParameters: {},
                body: undefined
            });
        };

        it.each([
            { browser: "AVIF and WebP", accept: ACCEPTS_AVIF, type: "image/avif", format: "heif" },
            { browser: "WebP", accept: ACCEPTS_WEBP, type: "image/webp", format: "webp" },
            { browser: "neither", accept: ACCEPTS_NEITHER, type: "image/jpeg", format: "jpeg" }
        ])(
            "should answer format=auto with $type to a browser that accepts $browser",
            async ({ accept, type, format }) => {
                await store("photo.jpg", "image/jpeg", await createJpeg());

                const response = await request({ width: "128", format: "auto" }, { accept });

                const body = await readBody(response);
                const metadata = await sharp(body).metadata();
                expect(response.statusCode).toBe(200);
                expect(response.headers?.["content-type"]).toBe(type);
                expect(metadata.format).toBe(format);
                expect(metadata.width).toBe(128);
            }
        );

        it.each([ACCEPTS_AVIF, ACCEPTS_NEITHER])(
            "should tell caches that format=auto depends on Accept, next to Origin: %s",
            async accept => {
                await store("photo.jpg", "image/jpeg", await createJpeg());

                const response = await request({ format: "auto" }, { accept });

                expect(response.headers?.vary).toBe("accept, origin");
                expect(response.headers?.["cache-control"]).toContain(`max-age=${YEAR}`);
                expect(response.headers?.["cache-control"]).toContain(visibility);
            }
        );

        it("should read the Accept header in any case", async () => {
            await store("photo.jpg", "image/jpeg", await createJpeg());

            const response = await request({ format: "auto" }, { Accept: ACCEPTS_AVIF });

            expect(response.headers?.["content-type"]).toBe("image/avif");
        });

        it("should not vary by Accept without format=auto", async () => {
            await store("photo.jpg", "image/jpeg", await createJpeg());

            const response = await request({ width: "128" }, { accept: ACCEPTS_AVIF });

            expect(response.headers?.["content-type"]).toBe("image/jpeg");
            expect(response.headers?.vary).toBe("origin");
        });

        it("should keep an animated WebP animated with format=auto", async () => {
            await store("banner.webp", "image/webp", await createAnimatedWebp());

            const response = await request(
                { width: "128", format: "auto" },
                { accept: ACCEPTS_AVIF }
            );

            const body = await readBody(response);
            const metadata = await sharp(body, { animated: true }).metadata();
            expect(response.headers?.["content-type"]).toBe("image/webp");
            expect(metadata.format).toBe("webp");
            expect(metadata.pages).toBe(3);
        });

        it.each([{ width: "128" }, { width: "128", format: "auto" }])(
            "should serve the original, cached briefly, when an image can't be resized: %o",
            async query => {
                const damaged = await createDamagedJpeg();
                await store("photo.jpg", "image/jpeg", damaged);

                const response = await request(query, { accept: ACCEPTS_AVIF });

                const body = await readBody(response);
                const vary = "format" in query ? "accept, origin" : "origin";
                expect(response.statusCode).toBe(200);
                expect(body.equals(damaged)).toBe(true);
                expect(response.headers?.["content-type"]).toBe("image/jpeg");
                expect(response.headers?.["cache-control"]).toContain("max-age=60");
                expect(response.headers?.["cache-control"]).not.toContain(String(YEAR));
                expect(response.headers?.["cache-control"]).toContain(visibility);
                expect(response.headers?.vary).toBe(vary);
                expect(warn).toHaveBeenCalledExactlyOnceWith(
                    {
                        error: expect.objectContaining({ message: expect.stringContaining("JPEG") })
                    },
                    expect.stringContaining("Could not transform asset")
                );
            }
        );
    });
};
