import type { Account, Participant } from "@buddy/contracts";

/** What another module may read of an account: its id and name. */
export type AccountReference = Pick<Account, "id" | "name">;

/** What another module may read of a participant: its id, name and display order. */
export type ParticipantReference = Pick<Participant, "id" | "name" | "sortOrder">;
