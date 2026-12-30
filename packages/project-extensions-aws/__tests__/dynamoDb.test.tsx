import React from "react";
import { afterEach } from "vitest";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { renderExtensions } from "@webiny/project/services/GetProjectConfigService/renderExtensions.js";
import type { ProjectSdkParamsService } from "@webiny/project/abstractions/index.js";
import { DynamoDb } from "~/extensions/DynamoDb.js";

const sdkParams = { env: "dev" } as unknown as ProjectSdkParamsService.Params;

const renderConfig = async (children: React.ReactNode) => {
    const Extensions = () => <>{children}</>;
    return (await renderExtensions({ Extensions, sdkParams })) as Record<string, unknown>;
};

describe("<Infra.Core.DynamoDb />", () => {
    beforeEach(() => {
        vi.stubEnv("WEBINY_HOSTING_TYPE", "aws");
    });

    afterEach(() => {
        vi.unstubAllEnvs();
    });

    it("declares DynamoDB as the main storage", async () => {
        const config = await renderConfig(<DynamoDb />);

        expect(config).toHaveProperty("Infra/DynamoDb");
        expect(config["Project/DatabaseSetup"]).toEqual({ setupName: "ddb" });
    });

    it("isn't declared by its point-in-time recovery setting alone", async () => {
        const config = await renderConfig(<DynamoDb.Pitr enabled />);

        expect(config).toEqual({ "Infra/DynamoDb/Pitr": { enabled: true } });
    });

    it("keeps its point-in-time recovery setting next to it", async () => {
        const config = await renderConfig(
            <>
                <DynamoDb.Pitr enabled={false} />
                <DynamoDb />
            </>
        );

        expect(config["Infra/DynamoDb/Pitr"]).toEqual({ enabled: false });
        expect(config["Project/DatabaseSetup"]).toEqual({ setupName: "ddb" });
    });

    it("only works in AWS projects", async () => {
        vi.stubEnv("WEBINY_HOSTING_TYPE", "standalone");

        await expect(renderConfig(<DynamoDb />)).rejects.toThrow("Infra/DynamoDb");
    });
});
