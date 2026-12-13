export function previewId() {
  return typeof window === "undefined" ? null : new URLSearchParams(location.search).get("preview");
}
export function endpointUrl(endpoint: string) {
  const path = new URL("/api/" + endpoint, location.origin);
  const id = previewId();
  if (id) path.searchParams.set("preview", id);
  return path.href;
}
