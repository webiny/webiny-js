import * as React from "react";
import { Command as CommandPrimitive } from "cmdk";
import { cn } from "~/utils.js";
import { withStaticProps } from "~/utils.js";
import { Empty } from "./components/index.js";
import { Group } from "./components/index.js";
import { Input } from "./components/index.js";
import { Item } from "./components/index.js";
import { List } from "./components/index.js";
import { Loading } from "./components/index.js";
import { Separator } from "./components/index.js";

type CommandProps = React.ComponentPropsWithoutRef<typeof CommandPrimitive>;

const CommandBase = ({
    className,
    ...props
}: React.ComponentPropsWithoutRef<typeof CommandPrimitive>) => (
    <CommandPrimitive
        className={cn("flex h-full w-full flex-col outline-none", className)}
        {...props}
    />
);

const Command = withStaticProps(CommandBase, {
    Empty,
    Group,
    Input,
    Item,
    List,
    Loading,
    Separator
});

export { Command, type CommandProps };
