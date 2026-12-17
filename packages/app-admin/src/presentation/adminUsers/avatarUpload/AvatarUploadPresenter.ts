import { makeAutoObservable } from "mobx";
import { runInAction } from "mobx";
import { UploadUserFileUseCase } from "~/features/userUpload/index.js";
import { AvatarUploadPresenter as Abstraction } from "./abstractions.js";

// The purpose `api-file-manager` registers for avatars.
const AVATAR_UPLOAD_PURPOSE = "avatar";

class AvatarUploadPresenterImpl implements Abstraction.Interface {
    private uploading = false;
    private error: string | null = null;

    constructor(private uploadUserFile: UploadUserFileUseCase.Interface) {
        makeAutoObservable<AvatarUploadPresenterImpl, "uploadUserFile">(
            this,
            { uploadUserFile: false },
            { autoBind: true }
        );
    }

    get vm(): Abstraction.VM {
        return {
            uploading: this.uploading,
            error: this.error
        };
    }

    async upload(file: File): Promise<Abstraction.Value | null> {
        this.uploading = true;
        this.error = null;

        const result = await this.uploadUserFile.execute({ purpose: AVATAR_UPLOAD_PURPOSE, file });

        return runInAction(() => {
            this.uploading = false;
            if (result.isFail()) {
                this.error = result.error.message;
                return null;
            }
            const { key, url } = result.value;
            // The API gives every permanent upload a URL. Without one there is nothing to show.
            if (!url) {
                this.error = "The avatar was uploaded, but the API returned no URL for it.";
                return null;
            }
            return { id: key, src: url };
        });
    }

    dispose(): void {
        this.uploading = false;
        this.error = null;
    }
}

export const AvatarUploadPresenterImplementation = Abstraction.createImplementation({
    implementation: AvatarUploadPresenterImpl,
    dependencies: [UploadUserFileUseCase]
});
