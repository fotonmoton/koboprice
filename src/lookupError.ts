// Why looking a store up can fail, and what to tell the person. The messages
// are written for people choosing a book, not for developers; the technical
// detail (`detail`) is only for the log.
export type FailureKind =
  // Kobo didn't answer in time
  | "timeout"
  // the request never got an answer (offline, blocked by the browser, ...)
  | "network"
  // Kobo is limiting how many lookups we make (HTTP 429, or 403 from its bot
  // protection); trying again a bit later usually works
  | "blocked"
  // Kobo answered with an error
  | "server"
  // the page has a price we can't make sense of
  | "parse"
  // no exchange rate to convert the price to USD
  | "rates";

export type Failure = {
  kind: FailureKind | "unknown";
  message: string;
};

const MESSAGES: Record<FailureKind, string> = {
  timeout: "Kobo took too long to answer",
  network: "Couldn't reach Kobo",
  blocked: "Kobo is limiting lookups, try again in a few minutes",
  server: "Kobo had a problem, try again later",
  parse: "Couldn't read the price",
  rates: "Couldn't get exchange rates",
};

export class LookupError extends Error {
  readonly kind: FailureKind;
  readonly detail: string;

  constructor(kind: FailureKind, detail = "") {
    super(MESSAGES[kind]);
    this.name = "LookupError";
    this.kind = kind;
    this.detail = detail;
  }
}

// What to show for any error thrown while looking a store up.
export const toFailure = (error: unknown): Failure =>
  error instanceof LookupError
    ? { kind: error.kind, message: error.message }
    : { kind: "unknown", message: "Something went wrong" };
