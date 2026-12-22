import type { ScriptureCollection } from "./scripture-types.ts";

export type RemoteScriptureFetcher = (
  collection: ScriptureCollection,
  slug: string,
) => Promise<Response | null>;

export type RemoteCatalogFetcher = () => Promise<Response | null>;

let remoteFetcher: RemoteScriptureFetcher | null = null;
let remoteCatalogFetcher: RemoteCatalogFetcher | null = null;
let serverBibleIds = new Set<string>();
let serverQuranIds = new Set<string>();

export function registerRemoteScriptureFetcher(fn: RemoteScriptureFetcher): void {
  remoteFetcher = fn;
}

export async function fetchRemoteScripture(
  collection: ScriptureCollection,
  slug: string,
): Promise<Response | null> {
  if (!remoteFetcher) return null;
  return remoteFetcher(collection, slug);
}

export function registerRemoteCatalogFetcher(fn: RemoteCatalogFetcher): void {
  remoteCatalogFetcher = fn;
}

export async function fetchRemoteCatalog(): Promise<Response | null> {
  if (!remoteCatalogFetcher) return null;
  return remoteCatalogFetcher();
}

export function setServerScriptureIds(
  bibles: Iterable<string>,
  quran: Iterable<string>,
): void {
  serverBibleIds = new Set([...bibles].map((id) => id.trim().toUpperCase()));
  serverQuranIds = new Set([...quran].map((id) => id.trim().toUpperCase()));
}

export function isServerOwnedScripture(
  collection: ScriptureCollection,
  id: string,
): boolean {
  const canonical = id.trim().toUpperCase();
  return collection === "bibles"
    ? serverBibleIds.has(canonical)
    : serverQuranIds.has(canonical);
}
