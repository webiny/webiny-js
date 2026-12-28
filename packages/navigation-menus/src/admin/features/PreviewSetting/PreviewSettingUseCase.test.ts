import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Container } from "@webiny/di";
import { DomainError } from "@webiny/feature/admin";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { PreviewSettingFeature } from "./feature.js";

const withResponse = (respond: () => unknown): Container => {
    const container = new Container();
    container.registerInstance(MainGraphQLClient, {
        execute: async () => respond()
    } as unknown as MainGraphQLClient.Interface);
    PreviewSettingFeature.register(container);
    return container;
};

describe("PreviewSettingUseCase", () => {
    it("returns the preview as an ok Result", async () => {
        const preview = { url: "/a", reason: null, placeholder: null, errors: [], warnings: [] };
        const container = withResponse(() => ({
            navigationMenus: { previewSetting: { data: preview, error: null } }
        }));

        const result = await PreviewSettingFeature.resolve(container).useCase.execute("k", "v", {});

        expect(result.value).toEqual(preview);
    });

    it("fails with a DomainError when the request throws", async () => {
        const container = withResponse(() => {
            throw new Error("Network down");
        });

        const result = await PreviewSettingFeature.resolve(container).useCase.execute("k", "v", {});

        expect(result.isFail()).toBe(true);
        expect(result.error).toBeInstanceOf(DomainError);
    });
});
