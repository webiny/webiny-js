export interface WcpFetchParams {
    url: string;
    authorization: string;
    body: Record<string, any>;
    meta: Record<string, any>;
}

export const wcpFetch = async ({ url, authorization, body }: WcpFetchParams) => {
    const response = await fetch(url, {
        method: "POST",
        headers: { authorization },
        body: JSON.stringify(body)
    });

    const { status, statusText } = response;
    if (response.ok) {
        return {
            error: false,
            status,
            statusText,
            message: ""
        };
    }

    try {
        const json = await response.json();
        return { error: true, status, statusText, message: json.message };
    } catch {
        return { error: true, status, statusText, message: "" };
    }
};
