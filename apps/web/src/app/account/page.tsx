import { getCloudflareContext } from "@opennextjs/cloudflare";
import { loadAppConfig } from "../../lib/config";
import { Account } from "./account";
export const dynamic = "force-dynamic";
export default async function AccountPage() {
  const { env } = await getCloudflareContext({ async: true });
  const config = loadAppConfig(env);
  return <Account supportEmail={config.supportEmail} />;
}
