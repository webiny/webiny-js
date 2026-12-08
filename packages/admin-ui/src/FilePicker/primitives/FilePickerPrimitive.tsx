import * as React from "react";
import { cn } from "~/utils.js";
import { cva } from "~/utils.js";
import { type VariantProps } from "~/utils.js";
import { makeDecoratable } from "~/utils.js";
import { withStaticProps } from "~/utils.js";
import { FilePickerLabel } from "./components/index.js";
import { FilePickerDescription } from "./components/index.js";
import { Trigger } from "./components/index.js";
import type { Label } from "~/Label/index.js";
import type { InputPrimitiveProps } from "~/Input/index.js";
import { inputVariants } from "~/Input/index.js";
import { ImagePreview } from "./components/index.js";
import { RichItemPreview } from "./components/index.js";
import { TextOnlyPreview } from "./components/index.js";
import { FilePreview } from "./components/index.js";
import { FileItem } from "../domains/index.js";
import { type FileItemDto } from "../domains/index.js";
import { type FileItemFormatted } from "../domains/index.js";
import { useFilePicker } from "./useFilePicker.js";
import type { FilePreviewRendererProps } from "./components/types.js";
import type { TriggerRendererProps } from "./components/types.js";

const filePickerVariants = cva(
    [
        "w-full border-sm text-md peer rounded-md",
        "focus-visible:outline-none",
        "data-[disabled=true]:cursor-not-allowed",
        "flex flex-col items-start gap-y-sm-extra"
    ],
    {
        variants: {
            type: {
                area: [
                    "px-[calc(var(--padding-sm-extra)-(var(--border-width-sm)))] py-[calc(var(--padding-sm-extra)-(var(--border-width-sm)))]"
                ],
                compact: [
                    "py-[calc(var(--padding-xs-plus)-(var(--border-width-sm)))] px-[calc(var(--padding-sm)-(var(--border-width-sm)))]"
                ]
            },
            variant: {
                primary: "",
                secondary: "",
                ghost: ["hover:bg-transparent"]
            }
        },
        defaultVariants: {
            type: "area",
            variant: "primary"
        }
    }
);

interface FilePickerPrimitiveProps
    extends React.HTMLAttributes<HTMLDivElement>, VariantProps<typeof filePickerVariants> {
    /**
     * Custom styles for the container.
     */
    containerStyle?: React.CSSProperties;
    /**
     * Indicates if the file picker is disabled.
     */
    disabled?: boolean;
    /**
     * Indicates if the input field is invalid.
     * Refer to `InputPrimitiveProps["invalid"]` for possible values.
     */
    invalid?: InputPrimitiveProps["invalid"];
    /**
     * Label for the file picker.
     */
    label?: React.ReactElement<typeof Label> | React.ReactNode | string;
    /**
     * Description for the file picker.
     */
    description?: React.ReactNode | string;
    /**
     * Callback triggered when an item is edited.
     */
    onEditItem?: (item: FileItemFormatted | null) => void;
    /**
     * Callback triggered when an item is removed.
     */
    onRemoveItem?: (item: FileItemFormatted | null) => void;
    /**
     * Callback triggered when an item is selected.
     */
    onSelectItem: () => void;
    /**
     * Placeholder text for the file picker.
     */
    placeholder?: string;
    /**
     * Custom renderer for the file preview.
     */
    renderFilePreview?: (props: FilePreviewRendererProps) => React.ReactElement<any>;
    /**
     * Custom renderer for the trigger.
     */
    renderTrigger?: (props: TriggerRendererProps) => React.ReactElement<any>;
    /**
     * Custom styles for the file picker.
     */
    style?: React.CSSProperties;
    /**
     * Value of the selected file.
     */
    value?: FileItemDto | string | null;
}

const BaseFilePickerPrimitive = ({
    id,
    className,
    containerStyle,
    description,
    disabled,
    invalid,
    label,
    onEditItem,
    onRemoveItem,
    onSelectItem,
    placeholder,
    renderFilePreview,
    renderTrigger,
    type = "area",
    value,
    variant
}: FilePickerPrimitiveProps) => {
    const { vm } = useFilePicker({ value });

    return (
        <div
            data-disabled={disabled}
            className={cn(
                inputVariants({ variant, invalid }),
                filePickerVariants({ type, variant }),
                className
            )}
            style={containerStyle}
        >
            {type === "area" && (label || description) && (
                <div className={"w-full"}>
                    {label && (
                        <div className={"mb-xs"}>
                            {typeof label === "string" ? (
                                <FilePickerLabel
                                    htmlFor={id}
                                    label={label}
                                    className={"m-0"}
                                    disabled={disabled}
                                />
                            ) : (
                                label
                            )}
                        </div>
                    )}
                    {description && (
                        <FilePickerDescription
                            description={description}
                            disabled={disabled}
                            className={"m-0"}
                        />
                    )}
                </div>
            )}
            {vm.file ? (
                <FilePreview
                    disabled={disabled}
                    onEditItem={onEditItem ? () => onEditItem(vm.file) : undefined}
                    onRemoveItem={onRemoveItem ? () => onRemoveItem(vm.file) : undefined}
                    onReplaceItem={onSelectItem}
                    renderFilePreview={renderFilePreview}
                    type={type}
                    value={vm.file}
                />
            ) : (
                <Trigger
                    id={id}
                    disabled={disabled}
                    onSelectItem={onSelectItem}
                    renderTrigger={renderTrigger}
                    text={placeholder}
                    type={type}
                    variant={variant}
                />
            )}
        </div>
    );
};

const DecoratableFilePickerPrimitive = makeDecoratable(
    "FilePickerPrimitive",
    BaseFilePickerPrimitive
);

const FilePickerPrimitive = withStaticProps(DecoratableFilePickerPrimitive, {
    Preview: {
        Image: ImagePreview,
        RichItem: RichItemPreview,
        TextOnly: TextOnlyPreview
    }
});

export { FilePickerPrimitive, FileItem, type FilePickerPrimitiveProps, filePickerVariants };
