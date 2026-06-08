// Word detail screen: displays pronunciation variants, meanings, definitions, and examples.
// @ts-nocheck
import AudioPlayer from "@/components/AudioPlayer";
import DefinitionCard from "@/components/DefinitionCard";
import ErrorMessage from "@/components/ErrorMessage";
import LoadingSpinner from "@/components/LoadingSpinner";
import { useSearchHistory } from "@/context/SearchHistoryContext";
import {
    ERROR_MESSAGES,
    fetchWordDefinition,
    getFriendlyErrorMessage,
    normalizeSearchWord,
} from "@/services/dictionaryService";
import { useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const COLORS = {
  primary: "#2D6BE4",
  secondary: "#1A1A2E",
  background: "#F0F4FF",
  card: "#FFFFFF",
  text: "#1C1C1E",
  muted: "#6B7280",
  border: "#E5E7EB",
};

/**
 * Extracts all unique pronunciation variants from API entries.
 * Returns an array of { text, audio, label } objects.
 * Only includes entries that have at least a text or a valid audio URL.
 */
function extractPronunciations(entries) {
  const seen = new Set();
  const results = [];

  entries.forEach((entry) => {
    // The top-level `phonetic` field sometimes has a text without audio
    if (entry?.phonetic && !seen.has(entry.phonetic)) {
      seen.add(entry.phonetic);
      // Don't add yet — we'll pick it up from phonetics array or add as fallback below
    }

    (entry?.phonetics || []).forEach((p) => {
      const text = p?.text || "";
      const audio = typeof p?.audio === "string" && /^https?:\/\//i.test(p.audio)
        ? p.audio
        : "";

      // Skip if neither text nor audio
      if (!text && !audio) return;

      // Use text as dedup key; if no text, use audio URL
      const key = text || audio;
      if (seen.has(key)) return;
      seen.add(key);

      // Derive a human-readable label from the audio filename
      // e.g. "...water_us_1.mp3" → "US", "...water_uk.mp3" → "UK"
      let label = "";
      if (audio) {
        const filename = audio.split("/").pop() || "";
        if (/[-_]us[\d_]*/i.test(filename)) label = "US";
        else if (/[-_]uk[\d_]*/i.test(filename)) label = "UK";
        else if (/[-_]au[\d_]*/i.test(filename)) label = "AU";
        else if (/[-_]ca[\d_]*/i.test(filename)) label = "CA";
      }

      results.push({ text, audio, label });
    });
  });

  // If nothing came from phonetics array, fall back to top-level phonetic text
  if (results.length === 0) {
    const fallbackText = entries.find((e) => e?.phonetic)?.phonetic || "";
    if (fallbackText) {
      results.push({ text: fallbackText, audio: "", label: "" });
    }
  }

  return results;
}

function flattenMeanings(entries) {
  return entries.flatMap((entry) => (Array.isArray(entry?.meanings) ? entry.meanings : []));
}

export default function WordDetailScreen() {
  const params = useLocalSearchParams();
  const rawWordData = params?.wordData;

  const parsedWordData = useMemo(() => {
    try {
      return rawWordData ? JSON.parse(String(rawWordData)) : [];
    } catch {
      return [];
    }
  }, [rawWordData]);

  const initialWord = normalizeSearchWord(
    String(params?.word || parsedWordData?.[0]?.word || "")
  );

  const [wordData, setWordData] = useState(Array.isArray(parsedWordData) ? parsedWordData : []);
  const [requestedWord, setRequestedWord] = useState(initialWord);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(wordData.length ? "" : ERROR_MESSAGES.empty);
  const { addSearch } = useSearchHistory();

  useEffect(() => {
    const nextWordData = Array.isArray(parsedWordData) ? parsedWordData : [];
    const nextWord = normalizeSearchWord(
      String(params?.word || nextWordData?.[0]?.word || "")
    );
    setRequestedWord(nextWord);
    setWordData(nextWordData);
    setError(nextWordData.length ? "" : ERROR_MESSAGES.empty);
  }, [params?.word, rawWordData]);

  const word = normalizeSearchWord(wordData?.[0]?.word || requestedWord);
  const pronunciations = useMemo(() => extractPronunciations(wordData), [wordData]);
  const meanings = useMemo(() => flattenMeanings(wordData), [wordData]);

  const retrySearch = async () => {
    if (!word) {
      setError(ERROR_MESSAGES.empty);
      return;
    }
    try {
      setLoading(true);
      setError("");
      const data = await fetchWordDefinition(word);
      setWordData(data);
      addSearch(word);
    } catch (requestError) {
      setError(getFriendlyErrorMessage(requestError));
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        {loading ? <LoadingSpinner message="Refreshing word..." /> : null}

        {!loading && error ? <ErrorMessage message={error} onRetry={retrySearch} /> : null}

        {!loading && !error ? (
          <>
            <View style={styles.headerCard}>
              {/* Word title */}
              <Text selectable style={styles.wordTitle}>
                {word || "Unknown word"}
              </Text>

              {/* Pronunciation variants */}
              {pronunciations.length > 0 ? (
                <View style={styles.pronunciationsContainer}>
                  {pronunciations.map((item, index) => (
                    <View
                      key={`pronunciation-${index}`}
                      style={[
                        styles.pronunciationRow,
                        index < pronunciations.length - 1 && styles.pronunciationDivider,
                      ]}
                    >
                      <View style={styles.pronunciationLeft}>
                        {item.label ? (
                          <View style={styles.labelBadge}>
                            <Text style={styles.labelText}>{item.label}</Text>
                          </View>
                        ) : pronunciations.length > 1 ? (
                          <View style={styles.labelBadge}>
                            <Text style={styles.labelText}>{index + 1}</Text>
                          </View>
                        ) : null}
                        {item.text ? (
                          <Text selectable style={styles.phonetic}>
                            {item.text}
                          </Text>
                        ) : (
                          <Text style={styles.phoneticMuted}>No phonetic text</Text>
                        )}
                      </View>
                      <AudioPlayer audioUrl={item.audio} />
                    </View>
                  ))}
                </View>
              ) : (
                <Text style={styles.phoneticMuted}>No pronunciation available</Text>
              )}
            </View>

            {meanings.length ? (
              meanings.map((meaning, index) => (
                <DefinitionCard
                  key={`${meaning?.partOfSpeech || "meaning"}-${index}`}
                  meaning={meaning}
                />
              ))
            ) : (
              <ErrorMessage message={ERROR_MESSAGES.empty} onRetry={retrySearch} />
            )}
          </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    backgroundColor: COLORS.background,
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 32,
  },
  headerCard: {
    backgroundColor: COLORS.card,
    borderRadius: 20,
    elevation: 3,
    marginBottom: 16,
    padding: 20,
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
  },
  wordTitle: {
    color: COLORS.secondary,
    fontSize: 32,
    fontWeight: "800",
    textTransform: "capitalize",
    marginBottom: 14,
  },
  pronunciationsContainer: {
    borderTopColor: COLORS.border,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 12,
    gap: 0,
  },
  pronunciationRow: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 10,
  },
  pronunciationDivider: {
    borderBottomColor: COLORS.border,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  pronunciationLeft: {
    alignItems: "center",
    flex: 1,
    flexDirection: "row",
    gap: 10,
    marginRight: 12,
  },
  labelBadge: {
    backgroundColor: COLORS.primary,
    borderRadius: 6,
    minWidth: 32,
    paddingHorizontal: 7,
    paddingVertical: 3,
    alignItems: "center",
  },
  labelText: {
    color: "#FFFFFF",
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.5,
  },
  phonetic: {
    color: COLORS.muted,
    flex: 1,
    fontSize: 15,
    fontStyle: "italic",
  },
  phoneticMuted: {
    color: COLORS.muted,
    fontSize: 14,
    fontStyle: "italic",
    marginTop: 8,
  },
});
