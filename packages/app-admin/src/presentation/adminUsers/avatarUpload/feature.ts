import { createFeature } from "@webiny/feature/admin";
import { AvatarUploadPresenter as PresenterAbstraction } from "./abstractions.js";
import { AvatarUploadPresenterImplementation } from "./AvatarUploadPresenter.js";

/**
 * Uploading an avatar from the computer, for the account form and the user form. Needs the
 * UploadUserFile feature, which the admin registers at boot.
 */
export const AvatarUploadFeature = createFeature({
    name: "AdminUsers/AvatarUpload",
    register(container) {
        container.register(AvatarUploadPresenterImplementation).inSingletonScope();
    },
    resolve(container) {
        return {
            presenter: container.resolve(PresenterAbstraction)
        };
    }
});
