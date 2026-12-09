import React from "react";
import { Property, useIdGenerator } from "@webiny/react-properties";
import { createDecoratorFactory, makeDecoratable } from "@webiny/app";
import type { SettingsFieldDecoratorProps, SettingsFieldProps } from "./types.js";

const BaseSettingsField = makeDecoratable(
    "NavigationMenusSettingsField",
    ({ settingKey, remove = false }: SettingsFieldProps) => {
        const getId = useIdGenerator("settingsField");

        return (
            <Property id={getId(settingKey)} name={"settingsFields"} remove={remove} array={true}>
                <Property id={getId(settingKey, "key")} name={"key"} value={settingKey} />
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
