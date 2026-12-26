import { beforeEach, describe, expect, it, vi } from "vitest";
import type { S3 } from "@webiny/aws-sdk/client-s3/index.js";
import { Container } from "@webiny/di";
import { TenantContext } from "@webiny/api-core/features/tenancy/TenantContext/index.js";
import { FileContentsStorage } from "@webiny/api-file-manager/features/file/FileContentsStorage/index.js";
import { FolderPrefix } from "@webiny/api-file-manager/domain/file/FolderPrefix.js";
import { FileContentsStorageFeature } from "~/features/FileContentsStorage/feature.js";
import { S3Bucket, S3Client } from "~/assetDelivery/abstractions.js";

const s3 = {
    putObject: vi.fn(),
    deleteObject: vi.fn(),
    listObjectsV2: vi.fn(),
    deleteObjects: vi.fn(),
    getObject: vi.fn()
};

const createStorage = () => {
    const container = new Container();
    container.registerInstance(TenantContext, {
        getTenant: () => ({ id: "t1" })
    } as unknown as TenantContext.Interface);
    container.registerInstance(S3Client, s3 as unknown as S3);
    container.registerInstance(S3Bucket, "fm-bucket");
    FileContentsStorageFeature.register(container);
    return container.resolve(FileContentsStorage);
};

const s3Error = (name: string, httpStatusCode: number) => {
    return Object.assign(new Error(name), { name, $metadata: { httpStatusCode } });
};

describe("S3 file contents storage", () => {
    beforeEach(() => {
        s3.putObject.mockReset().mockResolvedValue({});
        s3.deleteObject.mockReset().mockResolvedValue({});
        s3.listObjectsV2.mockReset().mockResolvedValue({});
        s3.deleteObjects.mockReset().mockResolvedValue({});
        s3.getObject.mockReset();
    });

    it("should read the object's bytes from the tenant's files", async () => {
        s3.getObject.mockResolvedValue({
            Body: { transformToByteArray: async () => new TextEncoder().encode("hello") }
        });

        const result = await createStorage().read("tmp/2026-12-10/o/1/a.txt");

        expect(result.value?.toString()).toBe("hello");
        expect(s3.getObject).toHaveBeenCalledWith({
            Bucket: "fm-bucket",
            Key: "tenants/t1/files/tmp/2026-12-10/o/1/a.txt"
        });
    });

    it("should read nothing for a key with nothing stored under it", async () => {
        s3.getObject.mockRejectedValue(s3Error("NoSuchKey", 404));

        const result = await createStorage().read("tmp/2026-12-01/o/1/a.txt");

        expect(result.isOk()).toBe(true);
        expect(result.value).toBeNull();
    });

    it("should fail a read when the bucket is missing, rather than read nothing", async () => {
        s3.getObject.mockRejectedValue(s3Error("NoSuchBucket", 404));

        const result = await createStorage().read("tmp/2026-12-10/o/1/a.txt");

        expect(result.error?.code).toBe("FileManager/File/PersistenceError");
    });

    it("should fail a read when S3 fails", async () => {
        s3.getObject.mockRejectedValue(s3Error("InternalError", 500));

        const result = await createStorage().read("tmp/2026-12-10/o/1/a.txt");

        expect(result.error?.code).toBe("FileManager/File/PersistenceError");
    });

    it("should put the object where File Manager keeps the tenant's files, never overwriting", async () => {
        const contents = Buffer.from("generated");

        const result = await createStorage().put({
            key: "abc/report.txt",
            contents,
            contentType: "text/plain"
        });

        expect(result.isOk()).toBe(true);
        expect(s3.putObject).toHaveBeenCalledWith({
            Bucket: "fm-bucket",
            Key: "tenants/t1/files/abc/report.txt",
            Body: contents,
            ContentType: "text/plain",
            ContentLength: contents.byteLength,
            IfNoneMatch: "*"
        });
    });

    it.each([
        ["PreconditionFailed", 412],
        ["ConditionalRequestConflict", 409]
    ])("should return alreadyExists when S3 refuses the write with %s", async (name, status) => {
        s3.putObject.mockRejectedValue(s3Error(name, status));

        const result = await createStorage().put({
            key: "abc/a.txt",
            contents: Buffer.from("x"),
            contentType: "text/plain"
        });

        expect(result.isFail()).toBe(true);
        expect(result.error.code).toBe("FileManager/File/AlreadyExistsError");
    });

    it("should return a persistence error when the bucket write fails", async () => {
        s3.putObject.mockRejectedValue(s3Error("AccessDenied", 403));

        const result = await createStorage().put({
            key: "abc/a.txt",
            contents: Buffer.from("x"),
            contentType: "text/plain"
        });

        expect(result.isFail()).toBe(true);
        expect(result.error.code).toBe("FileManager/File/PersistenceError");
    });

    it("should delete the object from the tenant's files", async () => {
        const result = await createStorage().delete("abc/a.txt");

        expect(result.isOk()).toBe(true);
        expect(s3.deleteObject).toHaveBeenCalledWith({
            Bucket: "fm-bucket",
            Key: "tenants/t1/files/abc/a.txt"
        });
    });

    it("should delete every page of objects under the folder", async () => {
        s3.listObjectsV2
            .mockResolvedValueOnce({
                Contents: [{ Key: "tenants/t1/files/tmp/2026-12-01/o/1/a.txt" }],
                IsTruncated: true,
                NextContinuationToken: "page-2"
            })
            .mockResolvedValueOnce({
                Contents: [{ Key: "tenants/t1/files/tmp/2026-12-01/o/2/b.txt" }],
                IsTruncated: false
            });

        const result = await createStorage().deletePrefix(FolderPrefix.from("tmp/2026-12-01/"));

        expect(result.isOk()).toBe(true);
        expect(s3.listObjectsV2.mock.calls).toEqual([
            [
                {
                    Bucket: "fm-bucket",
                    Prefix: "tenants/t1/files/tmp/2026-12-01/",
                    ContinuationToken: undefined
                }
            ],
            [
                {
                    Bucket: "fm-bucket",
                    Prefix: "tenants/t1/files/tmp/2026-12-01/",
                    ContinuationToken: "page-2"
                }
            ]
        ]);
        expect(s3.deleteObjects.mock.calls).toEqual([
            [
                {
                    Bucket: "fm-bucket",
                    Delete: {
                        Objects: [{ Key: "tenants/t1/files/tmp/2026-12-01/o/1/a.txt" }],
                        Quiet: true
                    }
                }
            ],
            [
                {
                    Bucket: "fm-bucket",
                    Delete: {
                        Objects: [{ Key: "tenants/t1/files/tmp/2026-12-01/o/2/b.txt" }],
                        Quiet: true
                    }
                }
            ]
        ]);
    });

    it("should send no delete for an empty folder", async () => {
        const result = await createStorage().deletePrefix(FolderPrefix.from("tmp/2026-12-01/"));

        expect(result.isOk()).toBe(true);
        expect(s3.deleteObjects).not.toHaveBeenCalled();
    });

    it("should fail when S3 could not delete one of the objects", async () => {
        s3.listObjectsV2.mockResolvedValue({
            Contents: [{ Key: "tenants/t1/files/tmp/2026-12-01/o/1/a.txt" }]
        });
        s3.deleteObjects.mockResolvedValue({
            Errors: [{ Key: "tenants/t1/files/tmp/2026-12-01/o/1/a.txt", Message: "Denied" }]
        });

        const result = await createStorage().deletePrefix(FolderPrefix.from("tmp/2026-12-01/"));

        expect(result.isFail()).toBe(true);
        expect(result.error.code).toBe("FileManager/File/PersistenceError");
    });

    it("should go on with the next pages after a key S3 could not delete, and report every such key", async () => {
        s3.listObjectsV2
            .mockResolvedValueOnce({
                Contents: [{ Key: "tenants/t1/files/tmp/2026-12-01/o/1/a.txt" }],
                IsTruncated: true,
                NextContinuationToken: "page-2"
            })
            .mockResolvedValueOnce({
                Contents: [{ Key: "tenants/t1/files/tmp/2026-12-01/o/2/b.txt" }],
                IsTruncated: false
            });
        s3.deleteObjects
            .mockResolvedValueOnce({
                Errors: [{ Key: "tenants/t1/files/tmp/2026-12-01/o/1/a.txt", Message: "Denied" }]
            })
            .mockResolvedValueOnce({
                Errors: [{ Key: "tenants/t1/files/tmp/2026-12-01/o/2/b.txt", Message: "Locked" }]
            });

        const result = await createStorage().deletePrefix(FolderPrefix.from("tmp/2026-12-01/"));

        expect(s3.deleteObjects).toHaveBeenCalledTimes(2);
        expect(result.isFail()).toBe(true);
        expect(result.error.message).toContain(
            '"tenants/t1/files/tmp/2026-12-01/o/1/a.txt": Denied'
        );
        expect(result.error.message).toContain(
            '"tenants/t1/files/tmp/2026-12-01/o/2/b.txt": Locked'
        );
    });
});
