import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { DeleteFile } from "~/resolver/recordTypes/fileManager/DeleteFile.js";
import { createS3Client } from "@webiny/aws-sdk/client-s3/index.js";
import { HeadObjectCommand } from "@webiny/aws-sdk/client-s3/index.js";
import { S3Client } from "@webiny/aws-sdk/client-s3/index.js";
import { mockClient } from "aws-sdk-client-mock";
import { createMockSourceDeployment } from "~tests/mocks/deployments.js";
import { createMockTargetDeployment } from "~tests/mocks/deployments.js";
import { createLambdaClient } from "@webiny/aws-sdk/client-lambda/index.js";
import { InvokeCommand } from "@webiny/aws-sdk/client-lambda/index.js";
import { LambdaClient } from "@webiny/aws-sdk/client-lambda/index.js";
import { LambdaTrigger } from "~/resolver/lambda/LambdaTrigger.js";

describe("DeleteFile", () => {
    it("should return null if file does not exist", async () => {
        const mockedS3Client = mockClient(S3Client);

        mockedS3Client.on(HeadObjectCommand).resolves({
            ETag: "etag",
            $metadata: {
                httpStatusCode: 404
            }
        });
        const mockedLambdaClient = mockClient(LambdaClient);
        mockedLambdaClient.on(InvokeCommand).resolves({
            StatusCode: 200
        });

        const deleteFile = new DeleteFile({
            createS3Client: params => {
                return createS3Client(params);
            },
            getLambdaTrigger: () => {
                return new LambdaTrigger({
                    arn: "unknown",
                    createLambdaClient
                });
            }
        });

        const result = await deleteFile.handle({
            source: createMockSourceDeployment(),
            target: createMockTargetDeployment(),
            key: "test-file.txt"
        });

        expect(result).toBeNull();
    });

    it("should return null if error happens during HeadObjectCommand operation", async () => {
        const mockedS3Client = mockClient(S3Client);

        mockedS3Client.on(HeadObjectCommand).rejects();
        const mockedLambdaClient = mockClient(LambdaClient);
        mockedLambdaClient.on(InvokeCommand).resolves({
            StatusCode: 200
        });

        const deleteFile = new DeleteFile({
            createS3Client: params => {
                return createS3Client(params);
            },
            getLambdaTrigger: () => {
                return new LambdaTrigger({
                    arn: "unknown",
                    createLambdaClient
                });
            }
        });

        const result = await deleteFile.handle({
            source: createMockSourceDeployment(),
            target: createMockTargetDeployment(),
            key: "test-file.txt"
        });

        expect(result).toBeNull();
    });

    it("should trigger a lambda to delete file", async () => {
        const mockedS3Client = mockClient(S3Client);
        const mockedLambdaClient = mockClient(LambdaClient);

        mockedS3Client.on(HeadObjectCommand).resolves({
            ETag: "etag",
            $metadata: {
                httpStatusCode: 200
            }
        });
        mockedLambdaClient.on(InvokeCommand).resolves({
            StatusCode: 205
        });

        const deleteFile = new DeleteFile({
            createS3Client: params => {
                return createS3Client(params);
            },
            getLambdaTrigger: () => {
                return new LambdaTrigger({
                    arn: "unknown",
                    createLambdaClient
                });
            }
        });

        const result = await deleteFile.handle({
            source: createMockSourceDeployment(),
            target: createMockTargetDeployment(),
            key: "test-file.txt"
        });

        expect(result).toEqual({
            StatusCode: 205
        });
    });
});
