// The pattern for a rule: one file, one exported `rule`, a pure check on the context, and a
// refusal as HttpError with the status and a message in Portuguese.
import { HttpError } from "../http.ts";
import type { Rule } from "./index.ts";

export const rule: Rule = {
  on: "create",
  name: "ends-after-start",
  check({ booking }) {
    if (booking.ends_at <= booking.starts_at) {
      throw new HttpError(400, "o fim deve ser depois do início");
    }
  },
};
