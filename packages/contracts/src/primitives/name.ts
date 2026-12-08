import { type } from "arktype";

/** Maximum length of a user-given name (household, participant, account, income, expense). */
export const NAME_MAX_LENGTH = 120;

/** A user-given name: at least one non-whitespace character, at most {@link NAME_MAX_LENGTH} characters. */
export const nameSchema = type("string.nonblank").atMostLength(NAME_MAX_LENGTH);

export type Name = typeof nameSchema.infer;
