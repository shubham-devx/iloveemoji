"use client";

import { useEffect, useState } from "react";
import { DEFAULT_PREFERENCES, readPreferences, writePreferences } from "@/lib/preferences";
import type { UserPreferences } from "@/types/emoji";

export function usePreferences() {
  const [preferences, setPreferences] = useState<UserPreferences>(DEFAULT_PREFERENCES);
  const [ready, setReady] = useState(false);
  const [storageUnavailable, setStorageUnavailable] = useState(false);

  useEffect(() => {
    setPreferences(readPreferences());
    setReady(true);
  }, []);

  useEffect(() => {
    if (ready) setStorageUnavailable(!writePreferences(preferences));
  }, [preferences, ready]);

  return [preferences, setPreferences, storageUnavailable] as const;
}
