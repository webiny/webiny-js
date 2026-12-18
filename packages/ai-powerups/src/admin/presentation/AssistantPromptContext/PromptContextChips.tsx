import React from "react";
import { useEffect } from "react";
import { observer } from "mobx-react-lite";
import { useFeature } from "@webiny/app";
import { FileManager } from "@webiny/app-admin";
import type { FileManagerFileItem } from "@webiny/app-admin";
import { BrowserFilePicker } from "@webiny/app-admin/presentation/browserFilePicker/index.js";
import type { SelectedFile } from "@webiny/app-admin/presentation/browserFilePicker/index.js";
import { DropdownMenu } from "@webiny/admin-ui";
import { cn } from "@webiny/admin-ui";
import { ReactComponent as AddIcon } from "@webiny/icons/add.svg";
import { ReactComponent as AttachIcon } from "@webiny/icons/attach_file.svg";
import { ReactComponent as CloseIcon } from "@webiny/icons/close.svg";
import { ReactComponent as FileIcon } from "@webiny/icons/description.svg";
import { ReactComponent as ErrorIcon } from "@webiny/icons/error.svg";
import { ReactComponent as FolderIcon } from "@webiny/icons/folder_open.svg";
import { PromptContextFeature } from "./feature.js";
import type { PromptContextPresenter } from "./abstractions.js";

/** What the server reads an attached file as. */
const ACCEPT = [
    "text/*",
    "application/json",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
];

// The API's limit for a chat attachment, in `ChatAttachmentPurpose`. The picker defaults to 2 MB.
const MAX_FILE_SIZE = "10mb";

// Ten files of 10 MB each: the most files one question carries.
const MAX_TOTAL_SIZE = "100mb";

const CHIP =
    "inline-flex h-[24px] max-w-full items-center gap-xs rounded-full border-sm border-solid " +
    "border-neutral-muted bg-neutral-base px-sm text-sm text-neutral-primary transition-colors " +
    "hover:bg-neutral-light [&_svg]:size-[14px] [&_svg]:shrink-0 [&_svg]:fill-neutral-strong";

interface ContextMenuProps {
    label: string;
    noneLabel: string;
    options: PromptContextPresenter.Option[];
    selected: PromptContextPresenter.Option | null;
    onSelect: (id: string | null) => void;
}

/** One kind of context in the "+" menu, as a submenu of its presets. */
const ContextSubmenu = ({ label, noneLabel, options, selected, onSelect }: ContextMenuProps) => {
    if (options.length === 0) {
        return null;
    }

    return (
        <DropdownMenu.Item text={label}>
            {options.map(option => (
                <DropdownMenu.CheckboxItem
                    key={option.id}
                    checked={selected?.id === option.id}
                    onCheckedChange={() => onSelect(option.id)}
                    text={
                        <span className="flex flex-col">
                            <span>{option.name}</span>
                            {option.description ? (
                                <span className="text-sm text-neutral-strong line-clamp-1">
                                    {option.description}
                                </span>
                            ) : null}
                        </span>
                    }
                />
            ))}
            <DropdownMenu.Separator />
            <DropdownMenu.CheckboxItem
                checked={!selected}
                onCheckedChange={() => onSelect(null)}
                text={noneLabel}
            />
        </DropdownMenu.Item>
    );
};

interface ContextChipProps {
    label: string;
    selected: PromptContextPresenter.Option | null;
    onRemove: () => void;
}

/** A project or persona chosen in the "+" menu. */
const ContextChip = ({ label, selected, onRemove }: ContextChipProps) => {
    if (!selected) {
        return null;
    }

    return (
        <span className={CHIP} title={selected.description}>
            <span className="text-neutral-strong">{label}</span>
            <span className="truncate">{selected.name}</span>
            <button
                type="button"
                aria-label={`Remove ${label.toLowerCase()} ${selected.name}`}
                className="inline-flex"
                onClick={onRemove}
            >
                <CloseIcon />
            </button>
        </span>
    );
};

const toFile = (item: FileManagerFileItem): PromptContextPresenter.File => {
    return { id: item.id, name: item.name ?? item.id };
};

interface AttachmentChipProps {
    file: PromptContextPresenter.Attachment;
    onRemove: () => void;
}

/** An attached file. An upload shows its progress, or why it failed. */
const AttachmentChip = ({ file, onRemove }: AttachmentChipProps) => {
    const failed = file.status === "failed";
    const uploading = file.status === "uploading";

    return (
        <span
            className={cn(CHIP, failed && "border-destructive-default")}
            title={failed ? `Upload failed: ${file.error}` : undefined}
        >
            {failed ? <ErrorIcon /> : <FileIcon />}
            <span className="truncate">{file.name}</span>
            {uploading ? <span className="text-neutral-strong">{file.progress ?? 0}%</span> : null}
            <button
                type="button"
                aria-label={uploading ? `Stop uploading ${file.name}` : `Remove ${file.name}`}
                className="inline-flex"
                onClick={onRemove}
            >
                <CloseIcon />
            </button>
        </span>
    );
};

/**
 * The editors' composer controls. The "+" menu adds context: the project, who the assistant writes
 * for and in whose voice, and File Manager files. "Upload files" uploads files from the computer,
 * which the question box also takes by drop or paste. Each choice shows as a chip until removed.
 */
export const PromptContextChips = observer(() => {
    const { promptContext } = useFeature(PromptContextFeature);
    const vm = promptContext.vm;

    /*
     * A file the picker rejects is sent too. The server checks the same type and size before any
     * bytes go up, and its reason shows on the file's chip. Otherwise the file would vanish silently.
     */
    const upload = (files: SelectedFile[]) => {
        const browserFiles = files.map(file => file.src.file);
        void promptContext.uploadFiles(browserFiles);
    };

    useEffect(() => {
        promptContext.load();
    }, []);

    return (
        <>
            <FileManager
                multiple
                accept={ACCEPT}
                render={({ showFileManager }) => (
                    <DropdownMenu
                        trigger={
                            <button type="button" className={CHIP} aria-label="Add context">
                                <AddIcon />
                            </button>
                        }
                    >
                        <ContextSubmenu
                            label="Project"
                            noneLabel="No project"
                            options={vm.projects}
                            selected={vm.project}
                            onSelect={promptContext.setProject}
                        />
                        <ContextSubmenu
                            label="Reader persona"
                            noneLabel="No reader persona"
                            options={vm.readerPersonas}
                            selected={vm.readerPersona}
                            onSelect={promptContext.setReaderPersona}
                        />
                        <ContextSubmenu
                            label="Writer persona"
                            noneLabel="No writer persona"
                            options={vm.writerPersonas}
                            selected={vm.writerPersona}
                            onSelect={promptContext.setWriterPersona}
                        />
                        <DropdownMenu.Item
                            icon={
                                <DropdownMenu.Item.Icon
                                    label="File from File Manager"
                                    element={<FolderIcon />}
                                />
                            }
                            text="File from File Manager"
                            onClick={() =>
                                showFileManager((items: FileManagerFileItem[]) => {
                                    const files = items.map(toFile);
                                    promptContext.attachFiles(files);
                                })
                            }
                        />
                    </DropdownMenu>
                )}
            />
            <ContextChip
                label="Project"
                selected={vm.project}
                onRemove={() => promptContext.setProject(null)}
            />
            <ContextChip
                label="Reader"
                selected={vm.readerPersona}
                onRemove={() => promptContext.setReaderPersona(null)}
            />
            <ContextChip
                label="Writer"
                selected={vm.writerPersona}
                onRemove={() => promptContext.setWriterPersona(null)}
            />
            {vm.files.map(file => (
                <AttachmentChip
                    key={file.id}
                    file={file}
                    onRemove={() => promptContext.removeFile(file.id)}
                />
            ))}
            <BrowserFilePicker
                multiple
                accept={ACCEPT}
                maxSize={MAX_FILE_SIZE}
                multipleMaxSize={MAX_TOTAL_SIZE}
                onSuccess={upload}
                onError={(_errors, files) => upload(files)}
            >
                {({ browseFiles }) => (
                    <button
                        type="button"
                        className={CHIP}
                        title="Or drop files on the question box, or paste them into it"
                        onClick={() => browseFiles()}
                    >
                        <AttachIcon />
                        <span>Upload files</span>
                    </button>
                )}
            </BrowserFilePicker>
        </>
    );
});
