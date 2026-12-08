import * as React from "react";
import { useMemo } from "react";
import { cn } from "~/utils.js";
import { cva } from "~/utils.js";
import { makeDecoratable } from "~/utils.js";
import { type VariantProps } from "~/utils.js";
import { withStaticProps } from "~/utils.js";
import { Button } from "~/Button/index.js";
import { type ButtonProps } from "~/Button/index.js";
import { AlertIcon } from "./AlertIcon.js";
import { AlertSwatchBox } from "./AlertSwatchBox.js";
import { AlertPropsProvider } from "./AlertPropsProvider.js";
import { useAlertProps } from "./AlertPropsProvider.js";
import { AlertCloseButton } from "./AlertCloseButton.js";
import { defaultVariants } from "./constants.js";
import { useAdminUi } from "~/AdminUiProvider/index.js";

const alertVariants = cva(
    "flex gap-sm-plus items-start w-full rounded-lg [&_a]:font-semibold [&_a]:underline",
    {
        variants: {
            type: { info: "", success: "", warning: "", danger: "" },
            variant: { strong: "", subtle: "" },
            size: {
                md: "text-md py-sm-extra pl-md pr-sm-plus",
                sm: "text-sm py-xs-plus pr-xs-plus pl-sm-extra"
            }
        },
        defaultVariants,
        compoundVariants: [
            {
                type: "info",
                variant: "strong",
                className: "bg-neutral-dark text-neutral-light [&_a]:text-neutral-light!"
            },
            {
                type: "info",
                variant: "subtle",
                className: "bg-neutral-dimmed text-neutral-primary [&_a]:text-neutral-primary!"
            },
            {
                type: "success",
                variant: "strong",
                className: "bg-secondary text-neutral-light [&_a]:text-neutral-light!"
            },
            {
                type: "success",
                variant: "subtle",
                className: "bg-success-subtle text-neutral-primary [&_a]:text-neutral-primary!"
            },
            {
                type: "warning",
                variant: "strong",
                className: "bg-warning text-neutral-primary [&_a]:text-neutral-primary!"
            },
            {
                type: "warning",
                variant: "subtle",
                className: "bg-warning-subtle text-neutral-primary [&_a]:text-neutral-primary!"
            },
            {
                type: "danger",
                variant: "strong",
                className: "bg-destructive text-neutral-light [&_a]:text-neutral-light!"
            },
            {
                type: "danger",
                variant: "subtle",
                className: "bg-destructive-subtle text-neutral-primary [&_a]:text-neutral-primary!"
            }
        ]
    }
);

export interface AlertProps
    extends React.HTMLAttributes<HTMLDivElement>, VariantProps<typeof alertVariants> {
    showCloseButton?: boolean;
    icon?: React.ReactElement | null;
    onClose?: () => void;
    actions?: React.ReactElement;
    swatchColor?: string;
    swatchColorIcon?: boolean;
}

const AlertActionBase = (props: ButtonProps) => {
    const { variant: alertVariant } = useAlertProps();
    return (
        <Button
            text={"Button"}
            variant={alertVariant === "strong" ? "secondary" : "tertiary"}
            size={"sm"}
            {...props}
        />
    );
};

const AlertAction = makeDecoratable("AlertAction", AlertActionBase);

const AlertBase = (props: AlertProps) => {
    const { className, type, variant, size, swatchColor, actions, children, ...rootRestProps } =
        props;
    const { compileMarkdown } = useAdminUi();

    const backgroundColor = useMemo(() => {
        if (!swatchColor) {
            return;
        }

        return swatchColor + "66";
    }, [swatchColor]);

    return (
        <AlertPropsProvider props={props}>
            <div
                role="alert"
                className={cn(alertVariants({ type, variant, size }), className)}
                style={{ backgroundColor }}
                {...rootRestProps}
            >
                <AlertSwatchBox />
                <AlertIcon />
                <div className={"grow py-xxs"}>{compileMarkdown(children)}</div>
                {actions && <div className={"flex gap-sm"}>{actions}</div>}
                <AlertCloseButton />
            </div>
        </AlertPropsProvider>
    );
};

const Alert = withStaticProps(makeDecoratable("AlertBase", AlertBase), {
    Action: AlertAction
});

export { Alert };
