import { afterEach } from "vitest";
import { beforeEach } from "vitest";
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

const KEY = "tmp/2026-12-17/0123456789abcdef/abc/me.png";

const PREVIEW = "blob:http://admin.example.test/preview";

// A temporary upload has no URL until the user is saved.
const upload = (): UserUpload => {
    return { id: "abc", key: KEY, name: "me.png", type: "image/png", size: 5, url: null };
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
    beforeEach(() => {
        URL.createObjectURL = vi.fn(() => PREVIEW);
        URL.revokeObjectURL = vi.fn();
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it("uploads for the avatar purpose and returns the key with a preview of the file", async () => {
        const execute = vi.fn(async () => upload());
        const presenter = createPresenter(execute);
        const file = image();

        const value = await presenter.upload(file);

        expect(execute).toHaveBeenCalledWith({ purpose: "avatar", file });
        expect(URL.createObjectURL).toHaveBeenCalledWith(file);
        expect(value).toEqual({ id: KEY, src: PREVIEW });
        expect(presenter.vm).toEqual({ uploading: false, error: null });
    });

    it("releases the previews when the field unmounts", async () => {
        const presenter = createPresenter(async () => upload());

        await presenter.upload(image());
        presenter.dispose();

        expect(URL.revokeObjectURL).toHaveBeenCalledWith(PREVIEW);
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

        finish(upload());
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

    it("clears the last error when the next upload starts", async () => {
        let fail = true;
        const presenter = createPresenter(async () => {
            if (fail) {
                throw new GatewayError({ code: "X", message: "Too big." });
            }
            return upload();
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
