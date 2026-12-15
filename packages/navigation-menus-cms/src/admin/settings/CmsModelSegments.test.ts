import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { DomainError } from "@webiny/feature/admin";
import { Result } from "@webiny/feature/admin";
import { DescribeNodeTypeUseCase } from "@webiny/navigation-menus/admin/features/DescribeNodeType/abstractions/index.js";
import { SettingKeySegments } from "@webiny/navigation-menus/admin/features/SettingKeySegments/abstractions.js";
import { CmsModelSegmentsFeature } from "./CmsModelSegmentsFeature.js";

const setup = (answer: Result<unknown, DomainError>) => {
    const container = new Container();
    const execute = vi.fn(async () => answer);
    container.registerInstance(DescribeNodeTypeUseCase, {
        execute
    } as unknown as DescribeNodeTypeUseCase.Interface);
    CmsModelSegmentsFeature.register(container);
    const [provider] = container.resolveAll(SettingKeySegments);
    return { provider, execute };
};

describe("CmsModelSegments", () => {
    it("lists the models as segments with one describe call", async () => {
        const { provider, execute } = setup(
            Result.ok({
                models: [
                    { modelId: "article", name: "Article" },
                    { modelId: "product", name: "Product" }
                ]
            })
        );
        expect(provider.prefix).toBe("cms.models");
        expect(provider.label).toBe("Per model");
        expect(provider.loadErrorText).toBe("Couldn't load the models.");
        expect(provider.defaultsNote).toBe("Each model that uses this shows its own preview.");

        const result = await provider.list();

        expect(execute).toHaveBeenCalledTimes(1);
        expect(execute).toHaveBeenCalledWith("cmsModel");
        expect(result.isOk() && result.value).toEqual([
            { value: "article", label: "Article" },
            { value: "product", label: "Product" }
        ]);
    });

    it("passes a failed describe on", async () => {
        const error = new DomainError({ message: "Nope", code: "X/Failed" });
        const { provider } = setup(Result.fail(error));
        const result = await provider.list();
        expect(result.isFail() && result.error).toBe(error);
    });
});
