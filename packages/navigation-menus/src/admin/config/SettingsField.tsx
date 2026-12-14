import React from "react";
import { Property } from "@webiny/react-properties";
import { useIdGenerator } from "@webiny/react-properties";
import { createDecoratorFactory } from "@webiny/app";
import { makeDecoratable } from "@webiny/app";
import type { SettingsFieldDecoratorProps } from "./types.js";
import type { SettingsFieldProps } from "./types.js";

const BaseSettingsField = makeDecoratable(
    "NavigationMenusSettingsField",
    ({
        settingKey,
        input,
        emptyValue,
        previewContext,
        cascadeKeys,
        columns,
        valueLabels,
        remove = false
    }: SettingsFieldProps) => {
        const getId = useIdGenerator("settingsField");

        let inputProperty: React.ReactNode = null;
        if (input) {
            inputProperty = (
                <Property id={getId(settingKey, "input")} name={"input"} value={input} />
            );
        }
        let emptyValueProperty: React.ReactNode = null;
        if (emptyValue !== undefined) {
            emptyValueProperty = (
                <Property
                    id={getId(settingKey, "emptyValue")}
                    name={"emptyValue"}
                    value={emptyValue}
                />
            );
        }
        let previewContextProperty: React.ReactNode = null;
        if (previewContext) {
            previewContextProperty = (
                <Property
                    id={getId(settingKey, "previewContext")}
                    name={"previewContext"}
                    value={previewContext}
                />
            );
        }
        let cascadeKeysProperty: React.ReactNode = null;
        if (cascadeKeys) {
            cascadeKeysProperty = (
                <Property
                    id={getId(settingKey, "cascadeKeys")}
                    name={"cascadeKeys"}
                    value={cascadeKeys}
                />
            );
        }
        let columnsProperty: React.ReactNode = null;
        if (columns) {
            columnsProperty = (
                <Property id={getId(settingKey, "columns")} name={"columns"} value={columns} />
            );
        }
        let valueLabelsProperty: React.ReactNode = null;
        if (valueLabels) {
            valueLabelsProperty = (
                <Property
                    id={getId(settingKey, "valueLabels")}
                    name={"valueLabels"}
                    value={valueLabels}
                />
            );
        }

        return (
            <Property id={getId(settingKey)} name={"settingsFields"} remove={remove} array={true}>
                <Property id={getId(settingKey, "key")} name={"key"} value={settingKey} />
                {inputProperty}
                {emptyValueProperty}
                {previewContextProperty}
                {cascadeKeysProperty}
                {columnsProperty}
                {valueLabelsProperty}
            </Property>
        );
    }
);

const createDecorator = createDecoratorFactory<SettingsFieldDecoratorProps>()(
    BaseSettingsField,
    (decoratorProps, componentProps) => {
        if (decoratorProps.settingKey === "*") {
            return true;
        }

        return decoratorProps.settingKey === componentProps.settingKey;
    }
);

export const SettingsField = Object.assign(BaseSettingsField, { createDecorator });
