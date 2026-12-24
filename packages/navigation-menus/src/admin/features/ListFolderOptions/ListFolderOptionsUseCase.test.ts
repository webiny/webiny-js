import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Container } from "@webiny/di";
import { DomainError } from "@webiny/feature/admin";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import { MenuEditorPresenterFeature } from "~/admin/presentation/MenuEditor/feature.js";
import { ListFolderOptionsFeature } from "./feature.js";

const withResponse = (respond: () => unknown): Container => {
    const root = new Container();
    root.registerInstance(MainGraphQLClient, {
        execute: async () => respond()
    } as unknown as MainGraphQLClient.Interface);
    ListFolderOptionsFeature.register(root);
    const editor = root.createChildContainer();
    MenuEditorPresenterFeature.register(editor);
    return editor;
};

const execute = (editor: Container) => {
    return ListFolderOptionsFeature.resolve(editor).useCase.execute("wb:page");
};

describe("ListFolderOptionsUseCase", () => {
    it("returns the folders as path options", async () => {
        const editor = withResponse(() => ({
            aco: {
                listFolders: {
                    data: [
                        { id: "f2", title: "Controllers", parentId: "f1" },
                        { id: "f1", title: "Products", parentId: null }
                    ],
                    error: null
                }
            }
        }));

        const result = await execute(editor);

        expect(result.isOk()).toBe(true);
        expect(result.value).toEqual([
            { id: "f1", label: "Products" },
            { id: "f2", label: "Products / Controllers" }
        ]);
    });

    it("fails with the API's code", async () => {
        const editor = withResponse(() => ({
            aco: {
                listFolders: {
                    data: null,
                    error: { code: "SECURITY_NOT_AUTHORIZED", message: "Not authorized!" }
                }
            }
        }));

        const result = await execute(editor);

        expect(result.isFail()).toBe(true);
        const error = result.error;
        expect(error).toBeInstanceOf(DomainError);
        const reason = error instanceof DomainError ? error.reason : undefined;
        expect(reason).toBeInstanceOf(GatewayError);
        expect(error.is("SECURITY_NOT_AUTHORIZED")).toBe(true);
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
