// Redirect root to the drawer navigator entry point.
import { Redirect } from "expo-router";

export default function Index() {
  return <Redirect href="/(drawer)/" />;
}
