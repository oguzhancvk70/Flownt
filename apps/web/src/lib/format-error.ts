import { ApiError } from "./api";
import type { TranslationKey } from "./i18n";

export function errorMessageKey(error: unknown): TranslationKey {
  if (error instanceof ApiError) {
    const known = ["UNAUTHORIZED", "FORBIDDEN", "NOT_FOUND", "CONFLICT", "VALIDATION_ERROR"];
    if (known.includes(error.code)) return `errors.${error.code}` as TranslationKey;
  }
  return "errors.UNKNOWN_ERROR";
}

export function rawErrorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error) return error.message;
  return String(error);
}
