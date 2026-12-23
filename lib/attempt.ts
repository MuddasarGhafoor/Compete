import { unstable_rethrow } from "next/navigation";
import { fail, type ActionResult } from "@/lib/validation";

/**
 * Calls a Server Action from the browser. Without a connection the call throws, which would replace
 * the whole page with the error screen; this turns it into a normal "didn't work" answer instead.
 * Redirects still go through.
 */
export async function attempt<T extends ActionResult | void>(action: () => Promise<T>): Promise<T> {
  try {
    return await action();
  } catch (error) {
    unstable_rethrow(error);
    console.warn("Action failed:", error);
    return fail("That didn't go through. Check your connection and try again.") as T;
  }
}
