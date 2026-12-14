import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Container } from "@webiny/di";
import { DomainError } from "@webiny/feature/admin";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import { MenuEditorPresenterFeature } from "~/admin/presentation/MenuEditor/feature.js";
import { DescribeNodeTypeFeature } from "./feature.js";

const withResponse = (respond: () => unknown): Container => {
    const root = new Container();
    root.registerInstance(MainGraphQLClient, {
        execute: async () => respond()
    } as unknown as MainGraphQLClient.Interface);
    DescribeNodeTypeFeature.register(root);
    const editor = root.createChildContainer();
    MenuEditorPresenterFeature.register(editor);
    return editor;
};

const execute = (editor: Container) => {
    return DescribeNodeTypeFeature.resolve(editor).useCase.execute("cmsEntryList", {
        modelId: "article"
    });
};

describe("DescribeNodeTypeUseCase", () => {
    it("returns the API's data as an ok Result", async () => {
        const editor = withResponse(() => ({
            navigationMenus: {
                describeNodeType: { data: { fields: [], maxLimit: 100 }, error: null }
            }
        }));

        const result = await execute(editor);

        expect(result.isOk()).toBe(true);
        expect(result.value).toEqual({ fields: [], maxLimit: 100 });
    });

    it("fails with the app's code and keeps its data", async () => {
        const editor = withResponse(() => ({
            navigationMenus: {
                describeNodeType: {
                    data: null,
                    error: {
                        code: "NavigationMenusCms/Model/NotFound",
                        message: "Model not found.",
                        data: { modelId: "article" }
                    }
                }
            }
        }));

        const result = await execute(editor);

        expect(result.isFail()).toBe(true);
        const error = result.error;
        expect(error).toBeInstanceOf(DomainError);
        const reason = error instanceof DomainError ? error.reason : undefined;
        expect(reason).toBeInstanceOf(GatewayError);
        expect(error.message).toBe("Model not found.");
        expect(error.is("NavigationMenusCms/Model/NotFound")).toBe(true);
        expect(error.data).toEqual({ modelId: "article" });
    });

    it("fails with the default code when the request throws", async () => {
        const editor = withResponse(() => {
            throw new Error("Network down");
        });

        const result = await execute(editor);

        expect(result.isFail()).toBe(true);
        expect(result.error.code).toBe(DomainError.DEFAULT_CODE);
        expect(result.error.message).toBe("Network down");
    });
});
