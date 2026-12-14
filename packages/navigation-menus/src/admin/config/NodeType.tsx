import React from "react";
import { Property } from "@webiny/react-properties";
import { useIdGenerator } from "@webiny/react-properties";
import { createDecoratorFactory } from "@webiny/app";
import { makeDecoratable } from "@webiny/app";
import type { NodeTypeDecoratorProps } from "./types.js";
import type { NodeTypeProps } from "./types.js";

const BaseNodeType = makeDecoratable(
    "NavigationMenusNodeType",
    ({
        type,
        icon,
        description,
        form,
        leadForm,
        pickText,
        titleRequired,
        linkless,
        defaultData,
        placementLabel,
        titleDescription,
        titleFallbackTag,
        itemNoun,
        fieldLabels,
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
                {form ? <Property id={getId(type, "form")} name={"form"} value={form} /> : null}
                {leadForm ? (
                    <Property id={getId(type, "leadForm")} name={"leadForm"} value={leadForm} />
                ) : null}
                {pickText !== undefined ? (
                    <Property id={getId(type, "pickText")} name={"pickText"} value={pickText} />
                ) : null}
                {titleRequired ? (
                    <Property
                        id={getId(type, "titleRequired")}
                        name={"titleRequired"}
                        value={titleRequired}
                    />
                ) : null}
                {linkless !== undefined ? (
                    <Property id={getId(type, "linkless")} name={"linkless"} value={linkless} />
                ) : null}
                {defaultData ? (
                    <Property
                        id={getId(type, "defaultData")}
                        name={"defaultData"}
                        value={defaultData}
                    />
                ) : null}
                {placementLabel !== undefined ? (
                    <Property
                        id={getId(type, "placementLabel")}
                        name={"placementLabel"}
                        value={placementLabel}
                    />
                ) : null}
                {titleDescription ? (
                    <Property
                        id={getId(type, "titleDescription")}
                        name={"titleDescription"}
                        value={titleDescription}
                    />
                ) : null}
                {titleFallbackTag !== undefined ? (
                    <Property
                        id={getId(type, "titleFallbackTag")}
                        name={"titleFallbackTag"}
                        value={titleFallbackTag}
                    />
                ) : null}
                {itemNoun !== undefined ? (
                    <Property id={getId(type, "itemNoun")} name={"itemNoun"} value={itemNoun} />
                ) : null}
                {fieldLabels !== undefined ? (
                    <Property
                        id={getId(type, "fieldLabels")}
                        name={"fieldLabels"}
                        value={fieldLabels}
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
