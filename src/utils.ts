import { App, requestUrl, TFile } from "obsidian";
import type { ApiFormat } from "./types";
import { stripReasoningWrappers } from "./utils/stripReasoningWrappers";
import { validateServerUrl, isLoopbackHost, isLoopbackUrl } from "./utils/hostGuards";
import { openaiEndpoint } from "./utils/openaiEndpoint";
import { apiErrorMessage } from "./utils/llmError";
import { resolveModelKind, supportsJsonOutput } from "./utils/modelCapabilities";
import type { ModelKind, ModelKindSource } from "./utils/modelCapabilities";
import { noteMonth } from "./utils/noteMonth";

export interface OllamaModel {
    name: string;
    sizeGB: number;
    /** Convenience alias for `kind === "embedding"` — kept for existing callers. */
    isEmbedding: boolean;
    kind: ModelKind;
    source: ModelKindSource;
    /** False when the server's model list does not include JSON output for
     *  this model (AI curation asks for it); undefined when the server does
     *  not say. Not proof of failure: OpenRouter drops parameters a provider
     *  does not support, and many such models still answer in JSON. */
    jsonOutput?: boolean;
}

interface OllamaTagEntry {
    name: string;
    size: number;
    digest?: string;
    capabilities?: string[];
}

// Capabilities fetched from `/api/show`, cached across Settings repaints.
// The key carries the server URL because the same digest on a different
// server is a different model list — classifications are never shared
// between servers.
const showCapsCache = new Map<string, string[]>();

const SHOW_TIMEOUT_MS = 3000;

/**
 * Fill in `capabilities` for a tags entry that omitted it (Ollama < 0.30.0).
 * Any failure — non-200, timeout, malformed payload — degrades to undefined
 * so the caller falls through to the name heuristic. Only successes are cached.
 */
async function fetchShowCapabilities(url: string, entry: OllamaTagEntry, apiKey?: string): Promise<string[] | undefined> {
    const key = `${url.replace(/\/+$/, "")}|${entry.digest ?? entry.name}`;
    const cached = showCapsCache.get(key);
    if (cached) return cached;
    try {
        const resp = await withTimeout(requestUrl({
            url: `${url}/api/show`,
            method: "POST",
            headers: buildHeaders(apiKey),
            body: JSON.stringify({ model: entry.name }),
            throw: false,
        }), SHOW_TIMEOUT_MS, "Ollama show");
        if (resp.status !== 200) return undefined;
        const caps = (resp.json as { capabilities?: string[] } | undefined)?.capabilities;
        if (!Array.isArray(caps)) return undefined;
        showCapsCache.set(key, caps);
        return caps;
    } catch {
        return undefined;
    }
}

/**
 * List the models a server offers. `apiKey` is sent like on every other
 * request to that server: OpenAI-compatible services such as OpenAI itself
 * answer `/v1/models` with 401 without it.
 */
export async function fetchOllamaModels(url: string, format: ApiFormat = "ollama", apiKey?: string): Promise<OllamaModel[]> {
    try {
        validateServerUrl(url);

        if (format === "openai") {
            const resp = await requestUrl({ url: openaiEndpoint(url, "models"), headers: buildHeaders(apiKey), throw: false });
            if (resp.status !== 200) return [];
            const data = resp.json as { data?: Array<{ id: string; supported_parameters?: unknown }> };
            // `/v1/models` carries no type information — name heuristic only.
            return (data.data ?? []).map((m) => {
                const { kind, source } = resolveModelKind(m.id, undefined);
                const jsonOutput = supportsJsonOutput(m.supported_parameters);
                return {
                    name: m.id, sizeGB: 0, isEmbedding: kind === "embedding", kind, source,
                    ...(jsonOutput === undefined ? {} : { jsonOutput }),
                };
            });
        }

        const resp = await requestUrl({ url: `${url}/api/tags`, headers: buildHeaders(apiKey), throw: false });
        if (resp.status !== 200) return [];
        const data = resp.json as { models?: OllamaTagEntry[] };
        const entries = data.models ?? [];
        const capsList = await Promise.all(entries.map((m) =>
            m.capabilities !== undefined
                ? Promise.resolve<string[] | undefined>(m.capabilities)
                : fetchShowCapabilities(url, m, apiKey)
        ));
        return entries.map((m, i) => {
            const { kind, source } = resolveModelKind(m.name, capsList[i]);
            return { name: m.name, sizeGB: m.size / 1e9, isEmbedding: kind === "embedding", kind, source };
        });
    } catch {
        return [];
    }
}

export interface LLMReachability {
    reachable: boolean;
    endpoint: string;
    protocol: ApiFormat;
    reason?: string;
}

/**
 * Probe the configured LLM endpoint (Ollama or OpenAI-compatible) used by
 * AI curation. Surfaces the same shape regardless of protocol so callers
 * can render a uniform status line. Used by the Settings UI to answer the
 * "I enabled AI curation but nothing happens" support pattern in-place,
 * instead of forcing users to trigger description generation just to
 * discover the endpoint is down.
 */
export async function checkLLMReachable(
    cfg: { ollamaUrl: string; apiFormat: ApiFormat; apiKey: string },
): Promise<LLMReachability> {
    const endpoint = (cfg.ollamaUrl || "").replace(/\/+$/, "");
    const protocol = cfg.apiFormat;
    const result: LLMReachability = { reachable: false, endpoint, protocol };
    if (!endpoint) {
        result.reason = "no endpoint configured";
        return result;
    }
    try {
        validateServerUrl(endpoint);
    } catch (err) {
        result.reason = err instanceof Error ? err.message : String(err);
        return result;
    }
    const probeUrl = protocol === "ollama"
        ? `${endpoint}/api/tags`
        : openaiEndpoint(endpoint, "models");
    try {
        const resp = await withTimeout(
            requestUrl({
                url: probeUrl,
                method: "GET",
                headers: cfg.apiKey ? { Authorization: `Bearer ${cfg.apiKey}` } : {},
                throw: false,
            }),
            3000,
            "LLM reachability probe",
        );
        if (resp.status >= 200 && resp.status < 300) {
            result.reachable = true;
        } else {
            // The server's own words (e.g. "User not found." for a bad key)
            // say more than the bare status (issue #19).
            const detail = resp.text ? apiErrorMessage(resp.text, 120) : "";
            result.reason = detail ? `HTTP ${resp.status}: ${detail}` : `HTTP ${resp.status}`;
        }
    } catch (err) {
        result.reason = err instanceof Error ? err.message : "connection error";
    }
    return result;
}

export function cosineSimilarity(a: number[], b: number[]): number {
    const len = Math.min(a.length, b.length);
    if (len === 0) return 0;
    let dot = 0, normA = 0, normB = 0;
    for (let i = 0; i < len; i++) {
        dot += a[i] * b[i];
        normA += a[i] * a[i];
        normB += b[i] * b[i];
    }
    const denom = Math.sqrt(normA) * Math.sqrt(normB);
    return denom === 0 ? 0 : dot / denom;
}

export function stripFrontmatter(content: string): string {
    if (!content.startsWith("---")) return content;
    const end = content.indexOf("---", 3);
    if (end === -1) return content;
    return content.slice(end + 3).trim();
}

function buildHeaders(apiKey?: string): Record<string, string> {
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (apiKey) headers["Authorization"] = `Bearer ${apiKey}`;
    return headers;
}

// Host-safety guards moved to ./utils/hostGuards (unit-testable pure
// module; single definition of dangerous-host logic). Imported above and
// re-exported here so existing `from "./utils"` imports keep working.
export { validateServerUrl, isLoopbackHost, isLoopbackUrl };

export async function embedText(
    text: string,
    url: string,
    model: string,
    format: ApiFormat,
    apiKey?: string,
): Promise<number[]> {
    const results = await embedTexts([text], url, model, format, apiKey);
    return results[0] ?? [];
}

const EMBED_TIMEOUT_MS = 30000;

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
    let timer: number;
    // Swallow late rejection — if the timeout wins the race, a subsequent
    // rejection from `promise` would otherwise surface as an unhandled
    // rejection in the renderer console. Mirrors the same pattern in
    // OnboardingModal.withTimeout.
    void promise.catch(() => { /* late rejection swallowed by design */ });
    return Promise.race([
        promise.finally(() => window.clearTimeout(timer)),
        new Promise<never>((_, reject) => {
            timer = window.setTimeout(() => reject(new Error(`${label} timeout (${ms / 1000}s)`)), ms);
        }),
    ]);
}

export async function embedTexts(
    texts: string[],
    url: string,
    model: string,
    format: ApiFormat,
    apiKey?: string,
): Promise<number[][]> {
    if (texts.length === 0) return [];
    validateServerUrl(url);

    if (format === "openai") {
        const resp = await withTimeout(requestUrl({
            url: openaiEndpoint(url, "embeddings"),
            method: "POST",
            headers: buildHeaders(apiKey),
            body: JSON.stringify({ model, input: texts }),
            throw: false,
        }), EMBED_TIMEOUT_MS, "Embedding");
        if (resp.status !== 200) throw new Error(`API ${resp.status}: ${apiErrorMessage(resp.text)}`);
        const data = resp.json as { data?: Array<{ index: number; embedding: number[] }> };
        // OpenAI returns {data: [{embedding: [...]}, ...]} sorted by index
        return (data.data ?? [])
            .sort((a, b) => a.index - b.index)
            .map((d) => d.embedding ?? []);
    }

    // Ollama format — supports input as string[]
    const resp = await withTimeout(requestUrl({
        url: `${url}/api/embed`,
        method: "POST",
        headers: buildHeaders(apiKey),
        body: JSON.stringify({ model, input: texts }),
        throw: false,
    }), EMBED_TIMEOUT_MS, "Embedding");
    if (resp.status !== 200) throw new Error(`Ollama ${resp.status}: ${apiErrorMessage(resp.text)}`);
    const data = resp.json as { embeddings?: number[][] };
    return data.embeddings ?? [];
}

const LLM_TIMEOUT_MS = 60000;

/**
 * Request body for requestLlmJson. `numCtx` sets Ollama's context window:
 * without it Ollama uses its own default and silently cuts a longer prompt
 * (040 D2). OpenAI-compatible servers have no equivalent field.
 */
export function buildLlmRequestBody(
    settings: { llmModel: string; apiFormat: ApiFormat },
    prompt: string,
    opts: { numCtx?: number } = {},
): string {
    if (settings.apiFormat === "openai") {
        return JSON.stringify({
            model: settings.llmModel,
            messages: [{ role: "user", content: prompt }],
            response_format: { type: "json_object" },
        });
    }
    return JSON.stringify({
        model: settings.llmModel,
        messages: [{ role: "user", content: prompt }],
        stream: false,
        format: "json",
        think: false,
        ...(opts.numCtx ? { options: { num_ctx: opts.numCtx } } : {}),
    });
}

/**
 * Unified LLM JSON request with Ollama and OpenAI-compatible support.
 * The caller supplies a `parse` function that converts the raw content
 * string to T — it may throw on invalid payloads.
 */
export async function requestLlmJson<T>(
    settings: {
        ollamaUrl: string;
        llmModel: string;
        apiFormat: ApiFormat;
        apiKey?: string;
    },
    prompt: string,
    parse: (raw: string) => T,
    opts: { timeoutMs?: number; numCtx?: number } = {},
): Promise<T> {
    validateServerUrl(settings.ollamaUrl);
    const isOpenAI = settings.apiFormat === "openai";
    const endpoint = isOpenAI
        ? openaiEndpoint(settings.ollamaUrl, "chat/completions")
        : `${settings.ollamaUrl}/api/chat`;

    const body = buildLlmRequestBody(settings, prompt, { numCtx: opts.numCtx });

    const resp = await withTimeout(
        requestUrl({
            url: endpoint,
            method: "POST",
            headers: buildHeaders(settings.apiKey),
            body,
            throw: false,
        }),
        opts.timeoutMs ?? LLM_TIMEOUT_MS,
        "LLM",
    );

    if (resp.status !== 200) {
        throw new Error(`LLM ${resp.status}: ${apiErrorMessage(resp.text)}`);
    }

    const data = resp.json as {
        choices?: Array<{ message?: { content?: string } }>;
        message?: { content?: string };
    };
    const raw = isOpenAI
        ? (data.choices?.[0]?.message?.content ?? "")
        : (data.message?.content ?? "");
    return parse(stripReasoningWrappers(raw));
}

/**
 * Build an Obsidian wikilink from a note path + display title.
 * Strips `.md` extension, escapes `|` in title to `｜` (fullwidth)
 * so the display alias does not terminate early. Title `[`/`]` are
 * left as-is to preserve v0.3.x byte-for-byte output.
 */
export function toWikilink(path: string, title: string): string {
    const target = path.replace(/\.md$/, "");
    const safeTitle = title.replace(/\|/g, "\uff5c");
    return `[[${target}|${safeTitle}]]`;
}

/**
 * @deprecated Phase 4 (004 rebrand) — superseded by `src/indexer/chunker.ts`.
 * Kept only because searcher.ts / search-view.ts still depend on the v0.3.x
 * `embedText` helper; remove together when Phase 5 rewires those callers to
 * the EmbeddingProvider abstraction.
 */
export function splitChunks(text: string, size: number, overlap: number): string[] {
    if (text.length <= size) return [text];
    if (overlap >= size) overlap = 0;
    const step = size - overlap;
    const chunks: string[] = [];
    for (let i = 0; i < text.length; i += step) {
        chunks.push(text.slice(i, i + size));
        if (i + size >= text.length) break;
    }
    return chunks;
}

export function computeTitleBoost(query: string, title: string): number {
    const q = query.toLowerCase().trim();
    const t = title.toLowerCase().trim();
    if (!q || !t) return 0;

    // Exact match
    if (q === t) return 0.25;

    // One contains the other (partial title match)
    if (t.includes(q) || q.includes(t)) return 0.15;

    // Word overlap — handles both CJK (single-word titles) and multi-word Latin titles
    const qWords = q.split(/\s+/).filter(Boolean);
    const tWords = t.split(/\s+/).filter(Boolean);
    if (qWords.length > 0 && tWords.length > 0) {
        const matched = qWords.filter(w =>
            tWords.some(tw => tw.includes(w) || w.includes(tw))
        ).length;
        if (matched > 0) return 0.08 * (matched / qWords.length);
    }

    return 0;
}

export function renderResultItem(
    container: HTMLElement,
    result: import("./types").SearchResult,
    app: import("obsidian").App,
) {
    if (result.tier === "cold") container.addClass("is-cold");

    const titleRow = container.createDiv({ cls: "vault-curate-title-row" });
    titleRow.createSpan({
        text: result.tier === "cold" ? "\u2744\ufe0f" : "\ud83d\udd25",
        cls: `vault-curate-tier vault-curate-tier-${result.tier}`,
    });
    titleRow.createSpan({ text: result.title, cls: "vault-curate-title" });
    titleRow.createSpan({ text: result.score.toFixed(3), cls: "vault-curate-score" });

    // 034 D3: a search hit shows the passage that matched; everything else
    // (Discover, title-only hits) keeps the description / head preview.
    if (result.snippet) {
        renderSnippet(container, result.snippet);
    } else {
        const file = app.vault.getAbstractFileByPath(result.path);
        if (file instanceof TFile) {
            void getContentPreview(app, file).then(preview => {
                if (preview && container.isConnected) {
                    container.createDiv({ text: preview, cls: "vault-curate-desc" });
                }
            });
        }
    }

    const metaRow = container.createDiv({ cls: "vault-curate-meta" });
    // 046: when the note says it is from, so an old one is recognisable.
    const frontmatter: Record<string, unknown> | undefined =
        app.metadataCache.getCache(result.path)?.frontmatter;
    const month = noteMonth(frontmatter, result.path.replace(/^.*\//, "").replace(/\.md$/, ""));
    if (month) metaRow.createSpan({ text: month, cls: "vault-curate-date" });
    if (result.tags.length > 0) {
        metaRow.createSpan({ text: result.tags.join(", "), cls: "vault-curate-tags" });
    }
    if (result.matchedTags && result.matchedTags.length > 0) {
        metaRow.createSpan({ text: result.matchedTags.map((tag) => `#${tag}`).join(" "), cls: "vault-curate-tags" });
    }
    const folder = result.path.substring(0, result.path.lastIndexOf("/"));
    if (folder) {
        metaRow.createSpan({ text: folder, cls: "vault-curate-folder" });
    }
}

/** 034 D3: the matched passage, highlighted ranges as <mark>. Built from text
 *  nodes only (createEl with `text`), never HTML, so note content cannot
 *  inject markup. */
export function renderSnippet(parent: HTMLElement, snippet: import("./types").SearchSnippet): void {
    const el = parent.createDiv({ cls: "vault-curate-desc vault-curate-snippet" });
    let pos = 0;
    for (const [a, b] of snippet.ranges) {
        if (a > pos) el.createSpan({ text: snippet.text.slice(pos, a) });
        el.createEl("mark", { text: snippet.text.slice(a, b) });
        pos = b;
    }
    if (pos < snippet.text.length) el.createSpan({ text: snippet.text.slice(pos) });
}

/** Format a Date as `YYYY-MM-DD HH:MM+TZ:TZ` with the local timezone offset. */
export function formatLocalDateTime(d: Date): string {
    const tzOffset = -d.getTimezoneOffset();
    const sign = tzOffset >= 0 ? "+" : "-";
    const tzH = String(Math.floor(Math.abs(tzOffset) / 60)).padStart(2, "0");
    const tzM = String(Math.abs(tzOffset) % 60).padStart(2, "0");
    const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    const time = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
    return `${date} ${time}${sign}${tzH}:${tzM}`;
}

export async function getContentPreview(app: App, file: TFile, maxChars = 100): Promise<string> {
    const cache = app.metadataCache.getFileCache(file);
    const desc = cache?.frontmatter?.description as unknown;
    if (typeof desc === "string" && desc.length > 0) return desc;

    const raw = await app.vault.cachedRead(file);
    let body = stripFrontmatter(raw);
    body = body.replace(/^#+\s+.*\n?/, "").trim();
    if (body.length > maxChars) body = body.slice(0, maxChars) + "…";
    return body;
}
