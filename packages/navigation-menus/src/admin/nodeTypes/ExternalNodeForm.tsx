import React from "react";
import { Input } from "@webiny/admin-ui";
import type { NodeDataFormProps } from "~/admin/config/NodeDataFormProps.js";

export const ExternalNodeForm = ({ data, onChange, errors, readOnly }: NodeDataFormProps) => {
    const url = typeof data.url === "string" ? data.url : "";
    const error = errors.url;

    // `data-node-field`: a rejected save focuses the field in error (answer 137).
    return (
        <div data-node-field={"url"}>
            <Input
                label={"URL"}
                required
                placeholder={"https://"}
                value={url}
                onChange={value => onChange({ ...data, url: value })}
                validation={error ? { isValid: false, message: error } : undefined}
                disabled={readOnly}
            />
        </div>
    );
};
