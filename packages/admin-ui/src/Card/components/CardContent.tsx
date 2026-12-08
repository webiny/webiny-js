import * as React from "react";
import { cn } from "~/utils.js";
import { cva } from "~/utils.js";
import { type VariantProps } from "~/utils.js";
import { useCardProps } from "~/Card/components/CardPropsProvider.js";

const cardContentVariants = cva(
    ["border-md border-solid bg-neutral-base text-md text-neutral-strong overflow-hidden"],
    {
        variants: {
            cornerSize: {
                md: "rounded-lg",
                lg: "rounded-xl"
            },
            variant: {
                default: "border-transparent",
                accent: "border-accent-dimmed"
            },
            elevation: {
                none: "",
                small: "shadow-sm",
                medium: "shadow-md",
                large: "shadow-lg"
            }
        },
        defaultVariants: {
            cornerSize: "lg",
            variant: "default"
        }
    }
);

export interface CardContentProps extends VariantProps<typeof cardContentVariants> {
    className?: string;
    children: React.ReactNode;
}

const CardContent = ({ children }: CardContentProps) => {
    const { cornerSize, variant, elevation, className } = useCardProps();

    return (
        <div
            data-card="content"
            className={cn(cardContentVariants({ cornerSize, variant, elevation }), className)}
        >
            <div className={"flex flex-col justify-between w-full max-w-full h-full relative"}>
                {children}
            </div>
        </div>
    );
};

CardContent.displayName = "CardContent";

export { CardContent };
