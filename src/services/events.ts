import api, { refreshAccessToken } from "@/services/api";

export type ServerEvent = { id: string | null; type: string; data: unknown };

type Options = {
  getAccessToken: () => string | null;
  onEvent: (event: ServerEvent) => void;
  // The server could not replay what was missed: reload from the API.
  onResync: () => void;
  onStatus?: (connected: boolean) => void;
};

// Parses a text/event-stream body. Exported for tests.
export const parseSseChunk = (
  buffer: string,
): { events: ServerEvent[]; rest: string } => {
  const events: ServerEvent[] = [];
  const blocks = buffer.split("\n\n");
  const rest = blocks.pop() ?? "";
  for (const block of blocks) {
    let id: string | null = null;
    let type = "message";
    const data: string[] = [];
    for (const line of block.split("\n")) {
      if (line.startsWith(":")) continue; // comment / heartbeat
      const at = line.indexOf(":");
      const field = at === -1 ? line : line.slice(0, at);
      const value = at === -1 ? "" : line.slice(at + 1).replace(/^ /, "");
      if (field === "id") id = value;
      else if (field === "event") type = value;
      else if (field === "data") data.push(value);
    }
    if (data.length === 0 && id === null && type === "message") continue;
    let parsed: unknown = null;
    try {
      parsed = data.length ? JSON.parse(data.join("\n")) : null;
    } catch {
      parsed = null;
    }
    events.push({ id, type, data: parsed });
  }
  return { events, rest };
};

// EventSource cannot send an Authorization header, and tokens must never be put
// in a URL, so this reads the stream with fetch. It reconnects with backoff and
// resumes with Last-Event-ID. Returns a function that stops it.
export const connectEvents = (options: Options): (() => void) => {
  let stopped = false;
  let lastEventId: string | null = null;
  let controller: AbortController | null = null;
  let delay = 1000;

  const open = async (): Promise<void> => {
    const baseURL = String(api.defaults.baseURL ?? "");
    let token = options.getAccessToken();
    controller = new AbortController();
    const headers: Record<string, string> = { Accept: "text/event-stream" };
    if (token) headers.Authorization = `Bearer ${token}`;
    if (lastEventId) headers["Last-Event-ID"] = lastEventId;

    let response = await fetch(`${baseURL}/api/events`, {
      headers,
      credentials: "include",
      signal: controller.signal,
    });
    if (response.status === 401) {
      token = await refreshAccessToken();
      headers.Authorization = `Bearer ${token}`;
      response = await fetch(`${baseURL}/api/events`, {
        headers,
        credentials: "include",
        signal: controller.signal,
      });
    }
    if (!response.ok || !response.body) {
      throw new Error(`events stream failed: ${response.status}`);
    }
    options.onStatus?.(true);
    delay = 1000;
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    while (!stopped) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, "\n");
      const parsed = parseSseChunk(buffer);
      buffer = parsed.rest;
      for (const event of parsed.events) {
        if (event.id) lastEventId = event.id;
        if (event.type === "resync") options.onResync();
        else options.onEvent(event);
      }
    }
  };

  const loop = async (): Promise<void> => {
    while (!stopped) {
      try {
        await open();
      } catch {
        // network error, abort or a failed refresh: fall through and retry
      }
      options.onStatus?.(false);
      if (stopped) return;
      await new Promise((resolve) => setTimeout(resolve, delay));
      delay = Math.min(delay * 2, 30_000);
    }
  };
  void loop();

  return () => {
    stopped = true;
    controller?.abort();
  };
};
