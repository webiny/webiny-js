import React, { useEffect } from "react";
import { useRef } from "react";
import type { FloatingLinkEditorPlugin } from "@webiny/lexical-editor";
import { Button } from "@webiny/admin-ui";
import { Grid } from "@webiny/admin-ui";
import { Icon } from "@webiny/admin-ui";
import { IconButton } from "@webiny/admin-ui";
import { Input } from "@webiny/admin-ui";
import { Switch } from "@webiny/admin-ui";
import { Form } from "@webiny/form";
import { useBind } from "@webiny/form";
import { validation } from "@webiny/validation";
import { ReactComponent as GlobeIcon } from "@webiny/icons/language.svg";
import { ReactComponent as OpenInNew } from "@webiny/icons/open_in_new.svg";
import { ReactComponent as RemoveLink } from "@webiny/icons/link_off.svg";

type LexicalLinkForm = NonNullable<
    React.ComponentProps<typeof FloatingLinkEditorPlugin>["LinkForm"]
>;
type LinkFormProps = React.ComponentProps<LexicalLinkForm>;

export const LexicalLinkForm = ({ linkData, onSave, removeLink }: LinkFormProps) => {
    const onSubmit = (data: LinkFormProps["linkData"]) => {
        onSave(data);
    };

    return (
        <Form data={linkData} onSubmit={onSubmit} validateOnFirstSubmit submitOnEnter>
            {form => (
                <div className={"p-md"}>
                    <Grid gap={"small"}>
                        <Grid.Column span={12}>
                            <UrlInput />
                        </Grid.Column>
                    </Grid>
                    <div className={"flex w-full items-center justify-between mt-sm gap-sm"}>
                        <TargetSwitch />
                        <Button
                            variant={"ghost"}
                            size={"sm"}
                            text={`Remove link`}
                            className={"text-destructive-primary! [&_svg]:fill-destructive"}
                            onClick={removeLink}
                            icon={<Icon label={"Remove link"} icon={<RemoveLink />} />}
                        />
                        <Button
                            variant={"primary"}
                            size={"sm"}
                            text={`Save`}
                            onClick={form.submit}
                        />
                    </div>
                </div>
            )}
        </Form>
    );
};

const UrlInput = () => {
    const inputRef = useRef<HTMLInputElement | null>(null);

    const urlBind = useBind({
        name: "url",
        validators: validation.create("required,url:allowRelative:allowHref")
    });

    useEffect(() => {
        if (inputRef.current) {
            setTimeout(() => {
                inputRef.current?.focus();
            }, 10);
        }
    }, []);

    const openInNewTab = () => {
        if (urlBind.validation.isValid !== false && urlBind.value) {
            window.open(urlBind.value, "_blank");
        }
    };

    return (
        <Input
            {...urlBind}
            inputRef={ref => {
                inputRef.current = ref;
            }}
            variant={"secondary"}
            size={"md"}
            placeholder={"Enter link"}
            autoFocus={true}
            startIcon={<Icon label="globe" icon={<GlobeIcon />} />}
            endIcon={<IconButton variant="ghost" icon={<OpenInNew />} onClick={openInNewTab} />}
        />
    );
};

const TargetSwitch = () => {
    const targetBind = useBind({
        name: "target",
        defaultValue: "_self"
    });

    return (
        <Switch
            checked={targetBind.value === "_blank"}
            label={"Open in new tab"}
            onChange={value => {
                targetBind.onChange(value === true ? "_blank" : "_self");
            }}
        />
    );
};
