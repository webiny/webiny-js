import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import type { SettingPreview } from "~/admin/domain/settings/SettingPreview.js";
import { PreviewSettingGateway as GatewayAbstraction } from "./abstractions/index.js";
import { PreviewSettingGateway } from "./PreviewSettingGateway.js";

const createGateway = (execute: ReturnType<typeof vi.fn>): GatewayAbstraction.Interface => {
    const container = new Container();
    container.registerInstance(MainGraphQLClient, {
        execute
    } as unknown as MainGraphQLClient.Interface);
    container.register(PreviewSettingGateway);
    return container.resolve(GatewayAbstraction);
};

const preview: SettingPreview = {
    url: "/a/b",
    reason: null,
    placeholder: null,
    errors: [],
    warnings: [{ code: "W", message: "Careful" }]
};

describe("PreviewSettingGateway", () => {
    it("sends key, value and context and returns the preview", async () => {
        const execute = vi.fn().mockResolvedValue({
            navigationMenus: { previewSetting: { data: preview, error: null } }
        });

        await expect(createGateway(execute).execute("k", "/{slug}", { a: 1 })).resolves.toEqual(
            preview
        );

        const params = execute.mock.calls[0][0];
        expect(params.query).toContain("previewSetting");
        expect(params.variables).toEqual({ key: "k", value: "/{slug}", context: { a: 1 } });
    });

    it("keeps the API error code and data", async () => {
        const execute = vi.fn().mockResolvedValue({
            navigationMenus: {
                previewSetting: {
                    data: null,
                    error: { code: "NavigationMenus/Menu/NotFound", message: "No.", data: { a: 1 } }
                }
            }
        });

        const error = await createGateway(execute)
            .execute("k", "v", {})
            .catch((e: unknown) => e);

        expect(error).toBeInstanceOf(GatewayError);
        if (!(error instanceof GatewayError)) {
            throw error;
        }
        expect(error.data).toEqual({ a: 1 });
    });
});
