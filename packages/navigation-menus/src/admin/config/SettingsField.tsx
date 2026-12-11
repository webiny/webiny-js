import React from "react";
import { Property, useIdGenerator } from "@webiny/react-properties";
import { createDecoratorFactory, makeDecoratable } from "@webiny/app";
import type { SettingsFieldDecoratorProps, SettingsFieldProps } from "./types.js";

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

        return (
            <Property id={getId(settingKey)} name={"settingsFields"} remove={remove} array={true}>
                <Property id={getId(settingKey, "key")} name={"key"} value={settingKey} />
                {input && <Property id={getId(settingKey, "input")} name={"input"} value={input} />}
                {emptyValue !== undefined && (
                    <Property
                        id={getId(settingKey, "emptyValue")}
                        name={"emptyValue"}
                        value={emptyValue}
                    />
                )}
                {previewContext && (
                    <Property
                        id={getId(settingKey, "previewContext")}
                        name={"previewContext"}
                        value={previewContext}
                    />
                )}
                {cascadeKeys && (
                    <Property
                        id={getId(settingKey, "cascadeKeys")}
                        name={"cascadeKeys"}
                        value={cascadeKeys}
                    />
                )}
                {columns && (
                    <Property id={getId(settingKey, "columns")} name={"columns"} value={columns} />
                )}
                {valueLabels && (
                    <Property
                        id={getId(settingKey, "valueLabels")}
                        name={"valueLabels"}
                        value={valueLabels}
                    />
                )}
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
