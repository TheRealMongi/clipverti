import { getCloudflareContext } from "@opennextjs/cloudflare";
import { deletionEnabled } from "../../lib/account/handler";
import { googleAvailable } from "../../lib/auth/google";
import { loadAppConfig } from "../../lib/config";
import { Login } from "./login";
export const dynamic = "force-dynamic";
export default async function LoginPage() {
  const { env } = await getCloudflareContext({ async: true });
  const config = loadAppConfig(env);
  return (
    <Login
      supportEmail={config.supportEmail}
      googleEnabled={googleAvailable(env)}
      accountDeletionEnabled={deletionEnabled(env)}
    />
  );
}
