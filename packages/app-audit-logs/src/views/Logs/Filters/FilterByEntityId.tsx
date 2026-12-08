import React from "react";
import { useBind } from "@webiny/form";
import { useForm } from "@webiny/form";
import { Input } from "@webiny/admin-ui";
import type { IFilterFormData } from "~/views/Logs/Filters/types.js";

export const FilterByEntityId = () => {
    const { setValue } = useForm<IFilterFormData>();
    const bind = useBind({
        name: "entityId",
        beforeChange(value, cb) {
            if (!value) {
                cb(undefined);
                return;
            }
            setValue("app", undefined);
            setValue("entity", undefined);
            setValue("action", undefined);
            setValue("createdBy", undefined);
            cb(value);
        }
    });

    return <Input {...bind} label={"Entity ID"} size={"md"} placeholder={"Enter entity ID"} />;
};
