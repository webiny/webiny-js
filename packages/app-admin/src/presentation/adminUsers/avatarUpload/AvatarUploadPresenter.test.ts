import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { GatewayError } from "@webiny/app/errors/index.js";
import { UploadUserFileFeature } from "~/features/userUpload/feature.js";
import { UploadUserFileGateway } from "~/features/userUpload/abstractions.js";
import type { UserUpload } from "~/features/userUpload/abstractions.js";
import { AvatarUploadFeature } from "./feature.js";

const KEY = "uploads/0123456789abcdef/avatar/abc/me.png";

const upload = (url: string | null): UserUpload => {
    return { id: "abc", key: KEY, name: "me.png", type: "image/png", size: 5, url };
};

const createPresenter = (execute: UploadUserFileGateway.Interface["execute"]) => {
    const container = new Container();
    UploadUserFileFeature.register(container);
    container.registerInstance(UploadUserFileGateway, { execute });
    AvatarUploadFeature.register(container);
    return AvatarUploadFeature.resolve(container).presenter;
};

const image = () => new File(["image"], "me.png", { type: "image/png" });

describe("AvatarUploadPresenter", () => {
    it("uploads for the avatar purpose and returns the key and URL to save", async () => {
        const url = `https://api.example.test/files/${KEY}`;
        const execute = vi.fn(async () => upload(url));
        const presenter = createPresenter(execute);
        const file = image();

        const value = await presenter.upload(file);

        expect(execute).toHaveBeenCalledWith({ purpose: "avatar", file });
        expect(value).toEqual({ id: KEY, src: url });
        expect(presenter.vm).toEqual({ uploading: false, error: null });
    });

    it("shows it is uploading until the upload finishes", async () => {
        let finish: (value: UserUpload) => void = () => {};
        const presenter = createPresenter(() => {
            return new Promise<UserUpload>(resolve => {
                finish = resolve;
            });
        });

        const pending = presenter.upload(image());
        expect(presenter.vm.uploading).toBe(true);

        finish(upload("https://api.example.test/files/x"));
        await pending;
        expect(presenter.vm.uploading).toBe(false);
    });

    it("returns nothing and shows the API's reason when the upload fails", async () => {
        const presenter = createPresenter(async () => {
            throw new GatewayError({
                code: "FileManager/UserUpload/ValidationError",
                message: 'A file of type "image/svg+xml" can\'t be uploaded here.'
            });
        });

        const value = await presenter.upload(image());

        expect(value).toBeNull();
        expect(presenter.vm.error).toBe('A file of type "image/svg+xml" can\'t be uploaded here.');
    });

    it("returns nothing when the API gives the upload no URL", async () => {
        const presenter = createPresenter(async () => upload(null));

        const value = await presenter.upload(image());

        expect(value).toBeNull();
        expect(presenter.vm.error).toMatch(/no URL/);
    });

    it("clears the last error when the next upload starts", async () => {
        let fail = true;
        const presenter = createPresenter(async () => {
            if (fail) {
                throw new GatewayError({ code: "X", message: "Too big." });
            }
            return upload("https://api.example.test/files/x");
        });

        await presenter.upload(image());
        fail = false;
        await presenter.upload(image());

        expect(presenter.vm.error).toBeNull();
    });

    // The account form and the user form share the presenter.
    it("clears the error when the field unmounts", async () => {
        const presenter = createPresenter(async () => {
            throw new GatewayError({ code: "X", message: "Too big." });
        });

        await presenter.upload(image());
        presenter.dispose();

        expect(presenter.vm).toEqual({ uploading: false, error: null });
    });
});
