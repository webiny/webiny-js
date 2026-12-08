import * as React from "react";
import { cn } from "~/utils.js";
import { cva } from "~/utils.js";
import { type VariantProps } from "~/utils.js";
import { withStaticProps } from "~/utils.js";
import { Body } from "~/Table/components/index.js";
import { Caption } from "~/Table/components/index.js";
import { Cell } from "~/Table/components/index.js";
import { Direction } from "~/Table/components/index.js";
import { Footer } from "~/Table/components/index.js";
import { Head } from "~/Table/components/index.js";
import { Header } from "~/Table/components/index.js";
import { Resizer } from "~/Table/components/index.js";
import { Row } from "~/Table/components/index.js";

const tableWrapperVariants = cva("relative w-full overflow-auto", {
    variants: {
        sticky: {
            true: "overflow-clip"
        }
    }
});

const tableVariants = cva("w-full caption-bottom text-sm bg-white", {
    variants: {
        bordered: {
            true: "border-neutral-dimmed border-solid border-sm"
        }
    }
});

interface TableProps
    extends React.HTMLAttributes<HTMLTableElement>, VariantProps<typeof tableVariants> {
    sticky?: boolean;
}

const BaseTable = ({ className, bordered, sticky, ...props }: TableProps) => (
    <div className={cn(tableWrapperVariants({ sticky }))}>
        <table className={cn(tableVariants({ bordered }), className)} {...props} />
    </div>
);

const Table = withStaticProps(BaseTable, {
    Body,
    Caption,
    Cell,
    Direction,
    Footer,
    Head,
    Header,
    Resizer,
    Row
});

export { Table, type TableProps };
