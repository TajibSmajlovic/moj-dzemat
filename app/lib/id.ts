import { invariantResponse } from "#app/lib/invariant";

type RequireIdOptions = {
  message?: string;
  responseInit?: ResponseInit;
};

export function requireId(value: unknown, options: RequireIdOptions = {}): string {
  invariantResponse(
    typeof value === "string" && value.length > 0,
    options.message ?? "Missing id",
    options.responseInit,
  );

  return value;
}

const CREATE_ID_PATTERN = /^[a-f0-9-]{36}$/;

/**
 * The client-generated UUID a create form submits, so a repeated submission
 * saves one row. Anything else yields `undefined` and the database picks an id.
 */
export function createIdFrom(formData: FormData): string | undefined {
  const value = formData.get("createId");

  return typeof value === "string" && CREATE_ID_PATTERN.test(value) ? value : undefined;
}
