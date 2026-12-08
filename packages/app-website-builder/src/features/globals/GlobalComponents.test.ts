import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient";
import { ListGlobalComponentsFeature } from "./listGlobalComponents/feature.js";
import { ListGlobalComponentsUseCase } from "./listGlobalComponents/abstractions.js";
import { SaveGlobalComponentFeature } from "./saveGlobalComponent/feature.js";
import { SaveGlobalComponentUseCase } from "./saveGlobalComponent/abstractions.js";

const createContainer = (execute: ReturnType<typeof vi.fn>) => {
    const container = new Container();
    container.registerInstance(MainGraphQLClient, { execute } as any);
    ListGlobalComponentsFeature.register(container);
    SaveGlobalComponentFeature.register(container);
    return container;
};

const record = { name: "header", language: "en", elements: {}, bindings: {} } as any;

describe("Global component use cases", () => {
    it("lists the global components", async () => {
        const execute = vi.fn().mockResolvedValue({
            websiteBuilder: { listGlobalComponents: { data: [record], error: null } }
        });

        const result = await createContainer(execute)
            .resolve(ListGlobalComponentsUseCase)
            .execute({ language: "en" });

        expect(result.isOk() && result.value).toEqual([record]);
    });

    it("fails with the API's error when listing fails", async () => {
        const execute = vi.fn().mockRejectedValue(new Error("Network error: failed to fetch"));

        const result = await createContainer(execute)
            .resolve(ListGlobalComponentsUseCase)
            .execute({ language: "en" });

        expect(result.isFail() && result.error.is("Core/Error/Unknown")).toBe(true);
    });

    it("fails with the API's error code and data when saving fails", async () => {
        const execute = vi.fn().mockResolvedValue({
            websiteBuilder: {
                saveGlobalComponent: {
                    data: null,
                    error: {
                        code: "WebsiteBuilder/GlobalComponent/ValidationError",
                        message: "Invalid elements.",
                        data: { name: "header" }
                    }
                }
            }
        });

        const result = await createContainer(execute)
            .resolve(SaveGlobalComponentUseCase)
            .execute({ globalComponent: record });

        expect(result.isFail()).toBe(true);
        if (result.isFail()) {
            expect(result.error.is("WebsiteBuilder/GlobalComponent/ValidationError")).toBe(true);
            expect(result.error.message).toBe("Invalid elements.");
            expect(result.error.data).toEqual({ name: "header" });
        }
    });
});
