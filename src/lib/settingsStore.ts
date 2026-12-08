import { load } from "@tauri-apps/plugin-store";
import { emit, listen } from "@tauri-apps/api/event";

/** Único acesso do front-end ao `settings.json`, compartilhado com o Rust. */
const STORE_FILE = "settings.json";
const CHANGED_EVENT = "fpaste://settings-changed";

export async function getSetting<T>(key: string): Promise<T | undefined> {
  const store = await load(STORE_FILE);
  return store.get<T>(key);
}

export async function setSetting(key: string, value: string | boolean): Promise<void> {
  const store = await load(STORE_FILE);
  await store.set(key, value);
  await store.save();
}

/** Avisa as outras janelas que tema/accent mudaram. */
export function notifySettingsChanged(): Promise<void> {
  return emit(CHANGED_EVENT);
}

export function onSettingsChanged(handler: () => void): Promise<() => void> {
  return listen(CHANGED_EVENT, handler);
}
