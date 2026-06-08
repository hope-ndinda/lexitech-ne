// Root layout: loads global styles and wraps the app in the search history context.
import { SearchHistoryProvider } from "@/context/SearchHistoryContext";
import "@/global.css";
import { Slot } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { GestureHandlerRootView } from "react-native-gesture-handler";

export const unstable_settings = {
  anchor: "(drawer)",
};

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SearchHistoryProvider>
        <Slot />
      </SearchHistoryProvider>
      <StatusBar style="auto" />
    </GestureHandlerRootView>
  );
}
