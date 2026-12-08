import type { HeadObjectCommandInput } from "@webiny/aws-sdk/client-s3/index.js";
import { AbortMultipartUploadCommand } from "@webiny/aws-sdk/client-s3/index.js";
import { CompleteMultipartUploadCommand } from "@webiny/aws-sdk/client-s3/index.js";
import { CreateMultipartUploadCommand } from "@webiny/aws-sdk/client-s3/index.js";
import { createS3Client } from "@webiny/aws-sdk/client-s3/index.js";
import { HeadObjectCommand } from "@webiny/aws-sdk/client-s3/index.js";
import { ListPartsCommand } from "@webiny/aws-sdk/client-s3/index.js";
import { S3Client } from "@webiny/aws-sdk/client-s3/index.js";
import { UploadPartCopyCommand } from "@webiny/aws-sdk/client-s3/index.js";
import { mockClient } from "aws-sdk-client-mock";
import { createCopyFileAction } from "~/worker/actions/copyFile/copyFileAction.js";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";

describe("copyFileAction", () => {
    beforeEach(() => {
        process.env.DEBUG = "true";
    });

    it("should fail to parse invalid input data", () => {
        console.log = vi.fn();

        const action = createCopyFileAction({
            createS3Client
        });

        const result = action.parse({
            unknownData: true
        });
        expect(result).toBeUndefined();
        expect(console.log).toHaveBeenCalledWith({
            message: "Validation failed.",
            code: "VALIDATION_FAILED_INVALID_FIELDS",
            data: {
                invalidFields: {
                    action: {
                        code: "invalid_value",
                        data: {
                            path: ["action"]
                        },
                        message: `Invalid input: expected "copyFile"`
                    },
                    key: {
                        code: "invalid_type",
                        data: {
                            path: ["key"]
                        },
                        message: "Invalid input: expected string, received undefined"
                    },
                    source: {
                        code: "invalid_type",
                        data: {
                            path: ["source"]
                        },
                        message: "Invalid input: expected object, received undefined"
                    },
                    target: {
                        code: "invalid_type",
                        data: {
                            path: ["target"]
                        },
                        message: "Invalid input: expected object, received undefined"
                    }
                }
            },
            stack: expect.any(String)
        });
    });

    it("should parse input data", () => {
        const action = createCopyFileAction({
            createS3Client
        });

        const result = action.parse({
            action: "copyFile",
            key: "test-file.txt",
            source: {
                bucket: "source-bucket",
                region: "us-east-1"
            },
            target: {
                bucket: "target-bucket",
                region: "us-west-2"
            }
        });

        expect(result).toEqual({
            action: "copyFile",
            key: "test-file.txt",
            source: {
                bucket: "source-bucket",
                region: "us-east-1"
            },
            target: {
                bucket: "target-bucket",
                region: "us-west-2"
            }
        });
    });

    it("should copy a file", async () => {
        const mockedS3Client = mockClient(S3Client);
        mockedS3Client
            .on(AbortMultipartUploadCommand)
            .resolves({ $metadata: { httpStatusCode: 204 } });
        mockedS3Client
            .on(CompleteMultipartUploadCommand)
            .resolves({ $metadata: { httpStatusCode: 200 } });
        mockedS3Client.on(CreateMultipartUploadCommand).resolves({
            UploadId: "upload-id",
            $metadata: { httpStatusCode: 200 }
        });
        mockedS3Client.on(HeadObjectCommand).callsFake((input: HeadObjectCommandInput) => {
            if (input.Bucket === "target-bucket") {
                return null;
            }
            return {
                ContentLength: 1000,
                ETag: "something",
                $metadata: { httpStatusCode: 200 }
            };
        });
        mockedS3Client.on(UploadPartCopyCommand).resolves({
            CopyPartResult: {
                ETag: "etag",
                LastModified: new Date()
            },
            $metadata: { httpStatusCode: 200 }
        });
        mockedS3Client.on(ListPartsCommand).resolves({
            Parts: [],
            $metadata: { httpStatusCode: 200 }
        });

        const action = createCopyFileAction({
            createS3Client
        });

        await action.handle({
            data: {
                action: "copyFile",
                key: "test-file.txt",
                source: {
                    bucket: "source-bucket",
                    region: "us-east-1"
                },
                target: {
                    bucket: "target-bucket",
                    region: "us-west-2"
                }
            }
        });
    });
});
