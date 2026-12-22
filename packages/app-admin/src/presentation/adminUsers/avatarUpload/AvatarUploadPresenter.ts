import { makeAutoObservable } from "mobx";
import { runInAction } from "mobx";
import { UploadUserFileUseCase } from "~/features/userUpload/index.js";
import { AvatarUploadPresenter as Abstraction } from "./abstractions.js";

// The purpose `api-file-manager` registers for avatars.
const AVATAR_UPLOAD_PURPOSE = "avatar";

class AvatarUploadPresenterImpl implements Abstraction.Interface {
    private uploading = false;
    private error: string | null = null;
    // Preview URLs of the picked files, released when the field unmounts.
    private previews: string[] = [];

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
            /*
             * The avatar is a temporary upload until the user is saved, and has no URL yet. The
             * form shows the picked file, and the API replaces `src` with the file's URL on save.
             */
            const src = URL.createObjectURL(file);
            this.previews.push(src);
            return { id: result.value.key, src };
        });
    }

    dispose(): void {
        this.uploading = false;
        this.error = null;
        for (const preview of this.previews) {
            URL.revokeObjectURL(preview);
        }
        this.previews = [];
    }
}

export const AvatarUploadPresenterImplementation = Abstraction.createImplementation({
    implementation: AvatarUploadPresenterImpl,
    dependencies: [UploadUserFileUseCase]
});
