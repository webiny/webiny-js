import React, { useEffect, useMemo, useRef } from "react";
import type { FloatingLinkEditorPlugin } from "@webiny/lexical-editor";
import { Button, Grid, Icon, IconButton, Input, Switch } from "@webiny/admin-ui";
import { Form, useBind } from "@webiny/form";
import { validation } from "@webiny/validation";
import { ReactComponent as GlobeIcon } from "@webiny/icons/language.svg";
import { ReactComponent as OpenInNew } from "@webiny/icons/open_in_new.svg";
import { ReactComponent as RemoveLink } from "@webiny/icons/link_off.svg";

type LexicalLinkForm = NonNullable<
    React.ComponentProps<typeof FloatingLinkEditorPlugin>["LinkForm"]
>;
type LinkFormProps = React.ComponentProps<LexicalLinkForm>;

// The form submits on Enter from anything inside it, and that also stops the button's own click.
const keepEnterFromForm = (event: React.KeyboardEvent) => {
    if (event.key === "Enter") {
        event.stopPropagation();
    }
};

export const LexicalLinkForm = ({ linkData, onSave, removeLink, isNewLink }: LinkFormProps) => {
    const onSubmit = (data: LinkFormProps["linkData"]) => {
        onSave(data);
    };

    // Going straight from one link to another doesn't remount the form, it only gets new `linkData`.
    // A new object resets the form's errors, so the previous link's error isn't shown for this one.
    const invalidFields = useMemo(() => ({}), [linkData.url, linkData.target, linkData.alt]);

    return (
        <Form
            data={linkData}
            invalidFields={invalidFields}
            onSubmit={onSubmit}
            validateOnFirstSubmit
            submitOnEnter
        >
            {form => (
                <div className={"p-md"}>
                    <Grid gap={"small"}>
                        <Grid.Column span={12}>
                            <UrlInput />
                        </Grid.Column>
                    </Grid>
                    <div className={"flex w-full items-center justify-between mt-sm gap-sm"}>
                        <TargetSwitch />
                        {isNewLink ? (
                            <Button
                                variant={"ghost"}
                                size={"sm"}
                                text={`Cancel`}
                                onClick={removeLink}
                                onKeyDown={keepEnterFromForm}
                            />
                        ) : (
                            <Button
                                variant={"ghost"}
                                size={"sm"}
                                text={`Remove link`}
                                className={"text-destructive-primary! [&_svg]:fill-destructive"}
                                onClick={removeLink}
                                onKeyDown={keepEnterFromForm}
                                icon={<Icon label={"Remove link"} icon={<RemoveLink />} />}
                            />
                        )}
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

    // `validate` is deliberately not passed to the input, which would call it on every blur. The input
    // loses focus while the popover opens (the editor restores its selection), and again on mouse down
    // on "Save". An error that shows or hides at that point moves the button away from the cursor, and
    // the browser doesn't fire a click. The URL is validated on submit, and on change after that.
    const { validate, ...urlBind } = useBind({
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

    const onChange = async (value: string) => {
        await urlBind.onChange(value);

        // Clear the error as soon as the URL is corrected, also when it wasn't a submit that set it.
        if (urlBind.validation.isValid === false) {
            await validate();
        }
    };

    const openInNewTab = async () => {
        const { isValid } = await validate();
        if (isValid) {
            window.open(urlBind.value, "_blank");
        }
    };

    return (
        <Input
            {...urlBind}
            onChange={onChange}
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
