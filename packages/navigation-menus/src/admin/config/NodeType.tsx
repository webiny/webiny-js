import React from "react";
import { Property, useIdGenerator } from "@webiny/react-properties";
import { createDecoratorFactory, makeDecoratable } from "@webiny/app";
import type { NodeTypeDecoratorProps, NodeTypeProps } from "./types.js";

const BaseNodeType = makeDecoratable(
    "NavigationMenusNodeType",
    ({
        type,
        icon,
        description,
        after = undefined,
        before = undefined,
        remove = false
    }: NodeTypeProps) => {
        const getId = useIdGenerator("nodeType");

        const placeAfter = after !== undefined ? getId(after) : undefined;
        const placeBefore = before !== undefined ? getId(before) : undefined;

        return (
            <Property
                id={getId(type)}
                name={"nodeTypes"}
                remove={remove}
                array={true}
                before={placeBefore}
                after={placeAfter}
            >
                <Property id={getId(type, "type")} name={"type"} value={type} />
                {icon ? <Property id={getId(type, "icon")} name={"icon"} value={icon} /> : null}
                {description !== undefined ? (
                    <Property
                        id={getId(type, "description")}
                        name={"description"}
                        value={description}
                    />
                ) : null}
            </Property>
        );
    }
);

const createDecorator = createDecoratorFactory<NodeTypeDecoratorProps>()(
    BaseNodeType,
    (decoratorProps, componentProps) => {
        if (decoratorProps.type === "*") {
            return true;
        }

        return decoratorProps.type === componentProps.type;
    }
);

export const NodeType = Object.assign(BaseNodeType, { createDecorator });
