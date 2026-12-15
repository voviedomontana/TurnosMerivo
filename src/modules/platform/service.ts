import "server-only";
import { rpc } from "@/modules/auth/service";
import { platformOverview } from "./schemas";

/** The database only answers to the platform owner with a verified factor. */
export async function readPlatform() {
  return platformOverview.parse(await rpc("platform_overview"));
}
