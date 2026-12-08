import React from "react";
import { Text } from "~/Text/index.js";
import { type TextProps } from "~/Text/index.js";
import { cn } from "~/utils.js";
import { cva } from "~/utils.js";
import { makeDecoratable } from "~/utils.js";
import { type VariantProps } from "~/utils.js";
import { useAdminUi } from "~/AdminUiProvider/index.js";

const formComponentNoteVariants = cva("mt-sm text-neutral-strong", {
    variants: {
        disabled: {
            true: "text-neutral-disabled"
        }
    }
});

type FormComponentNoteProps = TextProps &
    VariantProps<typeof formComponentNoteVariants> & {
        text?: React.ReactNode;
    };

const DecoratableFormComponentNote = ({
    disabled,
    text,
    className,
    ...props
}: FormComponentNoteProps) => {
    const { compileMarkdown } = useAdminUi();

    if (!text) {
        return null;
    }

    return (
        <Text
            {...props}
            size={"sm"}
            as={"div"}
            className={cn(formComponentNoteVariants({ disabled }), className)}
        >
            {compileMarkdown(text)}
        </Text>
    );
};

const FormComponentNote = makeDecoratable("FormComponentNote", DecoratableFormComponentNote);

export { FormComponentNote, type FormComponentNoteProps };
