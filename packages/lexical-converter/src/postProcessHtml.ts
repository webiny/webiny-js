/*
 * The HTML comes from Lexical's `$generateHtmlFromNodes`, which only runs where a DOM `document`
 * exists, so the same `document` parses it here. A `<template>` keeps the content inert: no
 * images load and no event handlers run.
 */
export const postProcessHtml = (html: string) => {
    const template = document.createElement("template");
    template.innerHTML = html;

    // Replace <b> elements with their content (unwrap them).
    const boldElements = template.content.querySelectorAll("b");
    for (const element of boldElements) {
        element.replaceWith(...element.childNodes);
    }

    return template.innerHTML;
};
