import React, { useState } from "react";
import { Text, cn } from "@webiny/admin-ui";
import { createReactiveComponent } from "@webiny/app-admin";
import type { UploadPagePresenter } from "./abstractions.js";

interface UploadDropZoneProps {
    presenter: UploadPagePresenter.Interface;
}

/**
 * Where the person drops the file, or clicks to pick one. Only one file: the agent asked for one.
 */
export const UploadDropZone = createReactiveComponent(function UploadDropZone({
    presenter
}: UploadDropZoneProps) {
    // Purely visual: highlights the zone while a file is dragged over it.
    const [dragging, setDragging] = useState(false);

    const onDrop = (event: React.DragEvent<HTMLLabelElement>) => {
        event.preventDefault();
        setDragging(false);
        const file = event.dataTransfer.files.item(0);
        if (file) {
            presenter.upload(file);
        }
    };

    const onChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.item(0);
        // Picking the same file again after a failed upload fires `change` again.
        event.target.value = "";
        if (file) {
            presenter.upload(file);
        }
    };

    const className = cn(
        "flex flex-col items-center justify-center gap-xs p-xl rounded-lg border-2 border-dashed cursor-pointer text-center",
        dragging ? "border-accent-default bg-accent-subtle" : "border-neutral-dimmed"
    );

    return (
        <label
            className={className}
            onDragOver={event => {
                event.preventDefault();
                setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={onDrop}
            data-testid={"mcp-upload-drop-zone"}
        >
            <Text as={"div"} size={"md"} className={"font-semibold"}>
                {"Drop the file here"}
            </Text>
            <Text as={"div"} size={"sm"}>
                {"or click to choose it"}
            </Text>
            <input
                type={"file"}
                className={"sr-only"}
                aria-label={"File to upload"}
                onChange={onChange}
            />
        </label>
    );
});
