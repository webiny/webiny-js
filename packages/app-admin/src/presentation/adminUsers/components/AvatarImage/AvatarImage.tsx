import * as React from "react";
import { useEffect } from "react";
import { useFeature } from "@webiny/app";
import type { SingleImageUploadProps } from "~/components/SingleImageUpload.js";
import { SingleImageUpload } from "~/components/SingleImageUpload.js";
import { BrowserFilePicker } from "~/presentation/browserFilePicker/index.js";
import type { SelectedFile } from "~/presentation/browserFilePicker/index.js";
import { AvatarUploadFeature } from "~/presentation/adminUsers/avatarUpload/feature.js";
import { AvatarImagePreview } from "./AvatarImagePreview.js";
import { AvatarImageTrigger } from "~/presentation/adminUsers/components/AvatarImage/AvatarImageTrigger.js";
import { cn } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import { createReactiveComponent } from "~/presentation/createReactiveComponent.js";

// What the API's avatar upload purpose accepts.
const ACCEPT = ["image/png", "image/jpeg", "image/gif", "image/webp"];

const MAX_FILE_SIZE = "2mb";

/**
 * The avatar field: upload an image from the computer, or pick one from File Manager. An uploaded
 * avatar never shows in File Manager, and replacing it deletes it when the user is saved.
 */
export const AvatarImage = createReactiveComponent(
    ({ round, ...props }: SingleImageUploadProps) => {
        const { presenter } = useFeature(AvatarUploadFeature);

        useEffect(() => {
            return () => presenter.dispose();
        }, [presenter]);

        const { uploading, error } = presenter.vm;
        const disabled = props.disabled || uploading;

        /*
         * A file the picker rejects is uploaded too. The API checks the same type and size before any
         * bytes go up, and its reason shows under the avatar.
         */
        const upload = async (files: SelectedFile[]) => {
            const [file] = files;
            if (!file) {
                return;
            }
            const value = await presenter.upload(file.src.file);
            if (value) {
                props.onChange?.(value);
            }
        };

        return (
            <BrowserFilePicker
                accept={ACCEPT}
                maxSize={MAX_FILE_SIZE}
                onSuccess={upload}
                onError={(_errors, files) => upload(files)}
            >
                {({ browseFiles }) => (
                    <div className={"w-full flex-1"}>
                        <div
                            className={cn([
                                "size-[128px] mx-auto relative overflow-hidden",
                                round && "rounded-full"
                            ])}
                        >
                            <SingleImageUpload
                                {...props}
                                disabled={disabled}
                                className={"p-0 border-none!"}
                                variant={"ghost"}
                                type={"area"}
                                renderFilePreview={({ onReplaceItem, onRemoveItem, value }) => {
                                    return (
                                        <AvatarImagePreview
                                            onReplaceItem={onReplaceItem}
                                            onRemoveItem={onRemoveItem}
                                            onUpload={() => browseFiles()}
                                            value={value}
                                            disabled={disabled}
                                        />
                                    );
                                }}
                                renderTrigger={({ onSelectItem }) => {
                                    return (
                                        <AvatarImageTrigger
                                            disabled={disabled}
                                            onSelectItem={onSelectItem}
                                            onUpload={() => browseFiles()}
                                        />
                                    );
                                }}
                            />
                        </div>
                        {uploading && (
                            <Text as={"div"} size={"sm"} className={"mt-sm text-center"}>
                                {"Uploading..."}
                            </Text>
                        )}
                        {error && (
                            <Text
                                as={"div"}
                                size={"sm"}
                                className={"mt-sm text-center text-destructive-primary"}
                            >
                                {error}
                            </Text>
                        )}
                    </div>
                )}
            </BrowserFilePicker>
        );
    }
);
