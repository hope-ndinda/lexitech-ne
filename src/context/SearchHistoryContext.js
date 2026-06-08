// This context stores searched words persistently using AsyncStorage,
// prevents duplicates, limits history to 20 items, and exposes clear actions.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { createContext, useContext, useEffect, useState } from "react";
import { normalizeSearchWord } from "../services/dictionaryService";

const SearchHistoryContext = createContext(null);

const STORAGE_KEY = "@dictionary_search_history";
const MAX_HISTORY_ITEMS = 20;

export function SearchHistoryProvider({ children }) {
  const [history, setHistory] = useState([]);
  const [loaded, setLoaded] = useState(false);

  // Load history from storage on mount
  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            setHistory(parsed);
          }
        }
      })
      .catch(() => {})
      .finally(() => setLoaded(true));
  }, []);

  // Persist history to storage whenever it changes (skip initial load)
  useEffect(() => {
    if (!loaded) return;
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(history)).catch(() => {});
  }, [history, loaded]);

  const addSearch = (word) => {
    const normalized = normalizeSearchWord(word);
    if (!normalized) return;

    setHistory((prev) => {
      const filtered = prev.filter((item) => item !== normalized);
      return [normalized, ...filtered].slice(0, MAX_HISTORY_ITEMS);
    });
  };

  const clearHistory = () => {
    setHistory([]);
  };

  return (
    <SearchHistoryContext.Provider value={{ history, addSearch, clearHistory }}>
      {children}
    </SearchHistoryContext.Provider>
  );
}

export function useSearchHistory() {
  const context = useContext(SearchHistoryContext);

  if (!context) {
    throw new Error("useSearchHistory must be used within SearchHistoryProvider");
  }

  return context;
}
