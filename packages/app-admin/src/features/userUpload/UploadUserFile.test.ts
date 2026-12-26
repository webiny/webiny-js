import { describe, expect, it, vi } from "vitest";
import { Container } from "@webiny/di";
import { GatewayError } from "@webiny/app/errors/index.js";
import { UploadUserFileFeature } from "./feature.js";
import { UploadUserFileGateway } from "./abstractions.js";
import { UploadUserFileUseCase } from "./abstractions.js";
import type { UserUpload } from "./abstractions.js";

const UPLOAD: UserUpload = {
    id: "abc",
    key: "uploads/0123456789abcdef/avatar/abc/me.png",
    name: "me.png",
    type: "image/png",
    size: 5,
    url: "https://api.example.test/files/uploads/0123456789abcdef/avatar/abc/me.png"
};

const createContainer = (execute: UploadUserFileGateway.Interface["execute"]) => {
    const container = new Container();
    UploadUserFileFeature.register(container);
    container.registerInstance(UploadUserFileGateway, { execute });
    return container.resolve(UploadUserFileUseCase);
};

describe("UploadUserFileUseCase", () => {
    it("returns the uploaded file", async () => {
        const execute = vi.fn(async () => UPLOAD);
        const useCase = createContainer(execute);
        const file = new File(["image"], "me.png", { type: "image/png" });

        const result = await useCase.execute({ purpose: "avatar", file });

        expect(result.isOk()).toBe(true);
        expect(result.value).toEqual(UPLOAD);
        expect(execute).toHaveBeenCalledWith({ purpose: "avatar", file });
    });

    it("returns the API's error as a failed result", async () => {
        const useCase = createContainer(async () => {
            throw new GatewayError({
                code: "FileManager/UserUpload/ValidationError",
                message: "Too big."
            });
        });
        const file = new File(["image"], "me.png", { type: "image/png" });

        const result = await useCase.execute({ purpose: "avatar", file });

        expect(result.isFail()).toBe(true);
        expect(result.error.code).toBe("FileManager/UserUpload/ValidationError");
        expect(result.error.message).toBe("Too big.");
    });
});
