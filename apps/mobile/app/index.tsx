import { Redirect } from "expo-router";

import { LoadingScreen } from "../src/components/ui";
import { authClient } from "../src/lib/auth-client";

export default function IndexScreen() {
  const { data: session, isPending } = authClient.useSession();

  if (isPending) return <LoadingScreen />;

  return <Redirect href={session ? "/assets" : "/login"} />;
}
