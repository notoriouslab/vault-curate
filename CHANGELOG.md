# Changelog

## 1.17.0 — 2026-12-25

### Added
- **Search now looks at your tags.** A note whose `tags` property says what it is about can be found by that word even when the word appears nowhere in its title, description or text. Matching tags are shown on the result, so you can see why the note is there. This works in the sidebar, the search modal and on mobile, needs no index rebuild, and follows tag edits right away. The `search()` API searches tags too and returns the matching ones as `matchedTags`. Find Similar, Discover and the relation graph rank as before.
- **Results show when a note is from.** Search and Discover rows now show the year and month, such as `2009-08`, in front of the tags and folder, so an old note is recognisable at a glance. The date comes from the note's `created`, `date`, `pubDate` or `published` property, or from a file name that starts with a date like `2026-04-15` or `20260415`. A note with neither shows no date, and ranking and Hot/Cold are unchanged.

### Fixed
- **A Hot-only or Cold-only search no longer comes back short.** Notes from the other side used to take up places before being filtered out, so matching notes could be missing and the list could even be empty.
- **Files opened from outside your vault are no longer indexed.** Opening a Markdown file from another folder in Obsidian and then changing it used to add it to the search index, and with an external embedding server its text was sent there too. Such files are now ignored, and any already in the index are removed the next time Obsidian starts. The files themselves are not touched.
- **A note moved into an excluded folder leaves the index.** It used to be indexed again under its new path, and with an external embedding server its text was sent again. Notes moved there earlier, or while automatic indexing is off, are cleared the next time you run Update index.
- **A MOC no longer groups your earlier MOCs.** MOC files this plugin generated before are left out when you build one from search or Discover results, and you are told how many. They used to form a group of their own and push real notes into "other". Notes you select yourself in the file explorer are all kept.

## 1.16.0 — 2026-12-09

### Added
- **Work on several notes at once from the file explorer.** Select notes with Cmd/Ctrl-click or Shift-click, then right-click:
  - **VC: Generate descriptions for selected notes** writes a description for each note, up to 12 at a time. Notes that already have a description are rewritten too, but you are asked first. A description that is a list or a number is left alone.
  - **VC: Semantic path between these two notes** appears when exactly two notes are selected and draws the path between them straight away, without asking for the second note.
  - **VC: Generate MOC from selected notes** builds a MOC from just those notes, grouped by topic and listed by title. Notes that are not indexed yet are left out, and you are told how many.
  - **VC: Export selected notes to Canvas** lays the notes out around a center card, up to 12 at a time.
- **Folders and other files in the selection are skipped**, with a notice saying how many. Generating descriptions and the MOC need AI curation turned on, as they do elsewhere.

### Fixed
- **A description batch no longer stops when a note is moved or deleted partway.** That note counts as failed and the rest go on; the progress notice no longer stays on screen.
- **MOC file names use your local date.** A MOC made after midnight but before the UTC date changed was named after the previous day.
- **Each note in a simple MOC stays one list item.** The preview of a note with several paragraphs used to break out of the list.
- **A MOC that cannot be written now says so.** A simple MOC used to fail silently, and a grouped one blamed AI curation.
- **Slower AI curation models get to name every MOC group.** Naming a group now waits up to 60 seconds instead of 30; a large local model could take longer and the group got a generic name.

## 1.15.2 — 2026-10-30

### Fixed
- **When AI curation fails, the notice now says why (#19).** It used to say only "LLM failed", and the reason was only in the developer console. It now shows the server's own message, such as a wrong API key, no credits left, a model that is gone, or a request your provider's privacy settings blocked. This matters with hosted services such as OpenRouter, which do not list rejected requests in their activity page. The batch summary, the notice when AI curation cannot reach its server, and a new notice when AI could not name some groups in a MOC do the same. When the model answers but the answer is unusable (it only repeats the title, or has no description), the notice says that too.
- **The AI curation model list puts models without listed JSON support last (#19).** AI curation needs a JSON answer, and some models on OpenRouter (for example summarize-only models) reject that request every time. When the server says which models support it, as OpenRouter does, the others now sit in a last group, **JSON support not listed (may fail)**. They stay selectable, because many of them still answer in JSON; if you pick one, Settings says to choose another model if AI curation fails. Servers that do not say keep the list as before.
- **Embedding server errors show the server's message** instead of a cut-off piece of its raw reply.

## 1.15.1 — 2026-10-27

### Fixed
- **Closing the welcome screen no longer changes your settings.** Closing it with Esc or the close button now only remembers that you have seen it. **Skip for now** still keeps what you chose, without building the index.
- **The welcome screen no longer overwrites synced settings.** On a computer that already has your settings through sync but has no index yet, the welcome screen used to appear and could replace them with its own choices. It now appears only on first use. If a second computer loads the plugin before sync has brought your settings over, it can still appear once; let sync finish and restart Obsidian before choosing anything there.
- **Changing the embedding server address or API key no longer needs a restart.** On desktop, the new address and key take effect when you close Settings, or when you press Update index or Rebuild index; if they don't seem to apply, press Update index. On mobile they take effect when you leave the field.
- **A failed provider switch puts the previous provider back**, so Settings never shows a provider that is not running.
- **On mobile, an embedding server address such as `http://localhost:11434` is recognised as the phone itself.** Search now uses keywords only instead of trying a server that is not there, and Settings shows the note that explains this. If you run an embedding server on the phone itself, semantic search on that phone now falls back to keywords.
- **Model lists no longer send your API key to a half-typed address.** They now reload once you leave the server or key field.
- **Choosing an OpenAI-compatible server with AI curation on in the welcome screen now reminds you to pick an AI curation model**, since the default model is usually not on that server.
- **On desktop, Discover in the sidebar says to build the index first** when nothing has been indexed yet, including while a rebuild is running.

### Changed
- **Settings no longer has a "Re-run onboarding" button.** To switch the embedding provider, use the provider dropdown in Settings.
- **Model lists and the AI curation endpoint status reload when you leave the server or key field**, instead of half a second after you stop typing. The warning about sending a key over plain http still appears as you type.

## 1.15.0 — 2026-10-27

### Changed
- **The embedding server and the AI curation server each have their own API key (#19).** Until now one API key was sent to both servers, so pointing AI curation at a service such as OpenRouter while embeddings stayed on another server meant one of them always got the wrong key. Settings → AI Curation now has an **AI curation API key** field right under the AI curation server, and that key is sent only to the AI curation server. The **API key** at the top is now only for the embedding server and only shows when embeddings use Ollama or an OpenAI-compatible server. If AI curation uses the same server as embeddings (the AI curation server left empty) and its key is empty, it keeps using the embedding key, as before.

### Upgrading
- **Nothing stops working.** If your AI curation server is filled in and you had an API key, that key has been copied into the new AI curation API key field, so AI curation keeps sending what it sent before. If the two servers are different services, replace it with the AI curation service's own key.
- **Changing the embedding key no longer changes the key AI curation sends** once the AI curation server is filled in.
- **With the built-in embedding model, an API key you typed earlier can still be in use.** If you once used an external embedding server and switched back to built-in, AI curation on the same server still sends that old key, although its field is now hidden. Type a key in AI curation API key to use that one instead.
- **Synced devices:** update the plugin on every device. If AI curation suddenly answers 401 on one of them, type the key again in AI curation API key.

### Fixed
- **Model lists send the API key.** Servers that need a key to list their models, such as OpenAI-compatible services, used to show "Could not load the model list" even with the right key filled in.
- **The warning about sending a key over plain http appears as soon as you type the key**, not only after reopening Settings.

## 1.14.1 — 2026-10-27

### Fixed
- **OpenAI-compatible server addresses ending in `/v1` work (#19).** An address such as `https://openrouter.ai/api/v1`, or the `http://localhost:11434/v1` that the welcome screen suggests, used to become `…/v1/v1/…`, so the model list showed "Could not load the model list" and descriptions and embeddings failed. The address now works with or without `/v1` at the end.
- **Model lists follow the server address you type.** After editing the embedding server or AI curation server address in Settings, the model dropdowns kept showing the previous server's models until Settings was closed and reopened. They now reload about half a second after you stop typing, and the AI curation endpoint status re-checks the new address too.
- **Plugin review warning cleared.** The rule that leaves inline images out of the text sent for descriptions no longer contains a control character. No behaviour change.

## 1.14.0 — 2026-10-21

### Changed
- **Descriptions cover the whole note (#17).** AI curation used to read only the first 1,200 and last 800 characters of a note, so points in the middle of a long note were missed and the model filled the gap by guessing. It now reads six evenly spaced passages from start to end, within a fixed budget, with links and inline images left out. In blind side-by-side reviews of 18 descriptions of long notes, the new ones covered about 30% more of each note's main points. With Ollama, description requests now ask for a 6,144-token context so the server never quietly cuts the note short, and wait up to 120 seconds for large models.
- **Descriptions end at a full sentence.** English descriptions were cut at 500 characters, usually in the middle of a word. Descriptions now stay within about 500 characters (about 250 Chinese characters) and end at the last complete sentence.
- **English and Chinese prompts now ask for the same thing:** 2-3 complete sentences that open with what the note is about and cover the whole note.
- **Canvas labels drop more stock openings** such as "This note details…" or 「這份筆記探討了…」 for notes without tags.
- **The model hint is more honest.** Settings → AI Curation now suggests models of 4B or larger (for example gemma3:4b) and says that small local models occasionally get a detail wrong, such as who did what or why. Because the new descriptions say more, they also contain a few more of these slips; per point covered the rate stayed about the same, and only a much larger model (27B) made clearly fewer mistakes. The default model is unchanged.

### Fixed
- **Descriptions cut off by earlier versions can be repaired.** "Generate descriptions for current results" now also rewrites descriptions an earlier version cut off mid-sentence, and a notice says how many were repaired. Other existing descriptions are still left alone, and if you edit a description while a batch is running, your edit is kept.
- **A reply cut off midway is no longer saved as raw JSON** in a note's description.

## 1.13.0 — 2026-10-08

### Added
- **Canvas cards keep a readable label when you zoom out.** Relation graphs, semantic paths and exported search results now put each card in a frame labeled with the note's most distinctive tags: the ones rarest on that canvas, then rarest in your vault. A note without tags uses the start of its description instead. Zoomed all the way out, Obsidian shows only file names and these labels, so notes titled by date or number no longer look alike. Cards added by "Expand in this graph" get a label too; canvases you made earlier are left as they are. To move a card with its label, drag the label.
- **Choose where the built-in model is downloaded from (#16).** Settings → Model download source: Hugging Face (default) or a custom mirror URL, for networks that can't reach Hugging Face. Change it and click Rebuild; no restart and no re-index needed. When the download fails, the notice now says which host couldn't be reached and suggests switching the source or using Ollama, instead of only "Worker init failed: Failed to fetch".

### Changed
- **Relation graphs with many neighbors are spaced a little wider** so the new label frames never overlap.
## 1.12.0 — 2026-09-27

### Changed
- **Search moves the note you typed verbatim up to the top.** Type a note's heading exactly, the start of its title, or a sentence from it wrapped in double quotes (`"like this"`), and that note now moves up to the top of the results instead of being outranked by notes that merely use similar words or mean something similar. When several notes match the same way (for example, many titles start with the same words), they are ordered among themselves as before. For a heading or a quoted sentence, the snippet shows that passage with it highlighted. Other searches rank as before, on desktop and on mobile.

## 1.11.0 — 2026-09-25

### Added
- **Choose the language AI curation writes in (#15).** Settings → AI Curation → AI output language sets the language of generated descriptions, tags and topic-group names, independently of Obsidian's interface language. Pick English, 繁體中文 or 简体中文 to use prompts written in that language, or choose Custom and type any language name (for example Français). The default, "Follow interface language", behaves exactly as before. Only what you generate from now on changes; existing descriptions and tags are left alone, and fixed MOC labels such as "Miscellaneous" still follow the interface language.

### Changed
- **Chinese descriptions now start with what the note is about.** Generated descriptions in Traditional or Simplified Chinese used to open with stock phrases like 「本文探討」, which wasted the few characters visible in search previews and zoomed-out canvases. They now open with the subject itself. In testing with qwen3:1.7b on 16 notes, stock openings dropped to zero. English descriptions are unchanged: every rewording tried made small models open with "This note" more often, not less.

### Fixed
- **Plugin review warning cleared.** The search snippet renderer now builds its elements with Obsidian's own helpers. No behaviour change.

## 1.10.0 — 2026-09-24

### Added
- **Search results show the passage that matched, and clicking opens the note right there.** Each result now shows a short excerpt from the part of the note that earned its rank, with your search words highlighted, instead of the note's opening lines. Clicking a result opens the note scrolled to that passage and briefly flashes it, the same way Obsidian's own search does. When the note ranked on meaning rather than on your exact words, you see the passage it matched with, unless another matching passage actually contains your words, in which case that one is shown (search a person's name and you see the name). Discover and Find Similar rows are unchanged.
- **Alt+Enter in the search modal inserts a link.** It puts a link to the selected result at the cursor of the note you were editing, formatted per your link settings, instead of opening it. Cmd/Ctrl+Enter now opens the result in a new tab, as the modal's hint always said (it did nothing before).
- **Hot / Cold / All buttons under the search box.** They switch what search covers and edit the same setting as Settings → Advanced.

### Changed
- **Search now covers all notes by default, forgotten ones included.** It used to default to Hot notes only, which kept exactly the notes this plugin exists to resurface out of search results. Your saved choice is kept: if you are still on Hot, a one-time notice tells you how to switch.
- **The minimum score setting now says what it does.** It filters Find Similar, relation graphs and Discover; it never filtered search results, though its description said so.
- **The "Max embed characters" setting is gone.** Nothing had read it since the index moved to SQLite; changing it did nothing.

### Fixed
- **The built-in model now reads every note in full** (up to the existing 60,000-character indexing cap per note). It can only take in about 512 tokens at a time and silently dropped the rest, and notes were cut into 2,000-character pieces, roughly three times what it could read. In one real vault, 56% of the indexed text never reached the model; in a 2,500-note vault, 80% of the pieces were cut short. Notes are now cut to fit what the model reads, so a passage deep inside a long note can be found by meaning. On a test set of sentences taken from those previously unread passages, the right note came first for 54 of 58 queries (was 43). In the same test, 4 of 58 queries quoting a note's opening lines moved from first to second or third place. The index grows about 50%, and since the model now reads about 2.3 times as much text, a full rebuild takes correspondingly longer.
- **Your index upgrades itself.** If you use the built-in model, the first launch after updating re-indexes your notes in the background with a progress notice; close Obsidian midway and it picks up where it left off next time. Notes that keep failing are retried on the next two launches, then skipped with a notice. Ollama and OpenAI-compatible users are not re-indexed: their chunking has not changed. If you change the chunk size setting there, the next launch now re-indexes automatically in the same way.
- **Long notes no longer crowd out short ones in meaning-based ranking.** With notes cut into more pieces, a long note got many more chances to look similar to your query than a one-piece note, and short notes that matched better lost out. Ranking now accounts for how many pieces a note has.

### Known limitation
- **In editing view, clicking a result that sits inside a table does not scroll to that row.** Obsidian's own search behaves the same (tables are drawn as one block while editing). In reading view the click lands on the row.

## 1.9.0 — 2026-09-23

### Changed
- **Every setting is now searchable from Obsidian's settings search (Obsidian 1.13+).** The settings tab is now described declaratively, so on Obsidian 1.13 and later Obsidian renders it itself and indexes each option by name and description: type "chunk", "hot" or "synonym" in the settings search box and you land on the right row. On 1.13 the "Advanced" section becomes a sub-page you step into; on older versions the tab looks exactly as before (same rows, same collapsible Advanced section), because the same definitions are rendered the old way there. Nothing changes about what the settings do or how they are stored, and the minimum Obsidian version stays 1.7.2.

### Fixed
- **Plugin review warnings cleared.** The model picker now builds its options through Obsidian's own element helpers (pop-out window safe), and a few redundant type assertions and an unused import are gone. No behaviour change.

## 1.8.1 — 2026-09-23

### Fixed
- **Ollama embedding models no longer go missing from the model picker.** The Embedding model dropdown used to decide what counts as an embedding model by looking for "embed" in the name, so `bge-m3`, `bge-small-zh` and similar models were hidden and the only way out was renaming them (issue #14). The picker now asks Ollama itself: since Ollama 0.30.0 the model list reports each model's capabilities, and older servers are asked model by model; only endpoints that report nothing fall back to the name check. Both pickers also list every model the server has, grouped by kind (the kind the picker is for comes first), so a model the server classifies unexpectedly is still reachable instead of gone.
- **A failed rebuild now tells you why instead of stalling on "Indexing…".** When the configured model is not installed (or the server is down), Ollama rejects the first request within milliseconds, but the button never came back and the reason only appeared in the developer console. Rebuild and Update now show the server's own error as a notice and restore the button. The configured model is also flagged as "not installed" in the picker, with the `ollama pull` command to fix it, and the picker says so when the model list cannot be loaded at all.
- **Onboarding asks which Ollama embedding model to use.** Picking Ollama during setup used to silently keep the default model name, which fails on the first rebuild if that model was never pulled. Setup now lists the embedding models found on the server, preselects the first one, and blocks "Index my vault now" with the install command when none is installed.

## 1.8.0 — 2026-09-14

### Fixed
- **Two-character searches now find words inside longer phrases.** Searching `台北` used to miss a note that only ever writes 台北車站, and `金管` missed 金管會 — keyword search indexed Chinese text in 3-character windows, so a 2-character query could only match where the word happened to stand alone (measured on a real vault: only 24 of 81 notes were findable by the first two characters of their own title; now all 81 are). The index now also records 2-character windows, so short queries — names, places, abbreviations — hit wherever the word appears. Longer searches are effectively untouched (measured average result-position shift: 0.18 of one rank), queries stay as fast as before, and there is nothing to migrate — the keyword index is rebuilt in memory on load. The in-memory index does grow (roughly doubles; a few MB on a mid-size vault).
- **Emoji sitting next to Chinese text no longer breaks search around it.** A character-range typo (two identically-looking 豈 characters, different code points) made the tokenizer swallow emoji into the surrounding Chinese run, corrupting the indexed text within two characters of the emoji — `😀測試` could make 測試 unfindable in that note. Emoji now stand alone and the neighbouring text indexes cleanly.

## 1.7.0 — 2026-08-26

### Fixed
- **Keyword search no longer cares which variant character you typed.** Traditional Chinese mixes interchangeable spellings freely — 規劃書/規畫書, 臺北/台北, 計劃/計畫, 這裡/這裏 — and real vaults contain both forms of the same word (measured: 劃 90 vs 畫 114 occurrences in one vault, and a search for `規畫書` found 1 of the 10 notes that spell it 規劃書). The keyword leg now folds these variants on both the note side and the query side, using the same character table the semantic leg has used since 1.2.2 — so the two legs finally agree on spelling. Nothing to migrate: this applies immediately, no reindex needed. Searches that don't involve variant characters return byte-identical results.
- **The index file now shrinks after mass deletions.** Deleting or moving out a large part of your vault left the index file at its old size: the database hands freed space back to an internal free list and never returns it to the file (measured: a vault trimmed from ~2,500 notes to 126 was still carrying a 75MB index for 3.4MB of actual data — and your phone was downloading and loading all 75MB of it). **Rebuild index** and **Update index** now compact the file when a meaningful share of it is dead space, so it tracks what's actually in your vault. Day-to-day edits never trigger this; it costs a few milliseconds when it does run.
- **The synonym list actually works now.** The Advanced → Synonym list setting has existed since v0.1.0, but the code that applies it was silently dropped in an early rewrite — entries you added did nothing. It's wired back in: a query containing a listed term now also searches its synonyms, in both the keyword and semantic legs (fuzzy title matching deliberately keeps your raw query). This is the plugin's home for vocabulary no model can know — nicknames, org shorthand, private aliases — and it shines brightest on mobile, where search runs in keyword mode. An empty list behaves exactly as before.

## 1.6.0 — 2026-08-25

### Added
- **AI curation can now use its own server, separate from embedding.** A new optional **AI curation server** field in settings points description generation and MOC naming at one server while embedding stays on the main one. Leave it empty and everything works exactly as before, on the single URL. This matters when your LLM runs somewhere that doesn't serve embeddings — `mlx_lm.server`, for instance, answers chat but 404s embedding requests, so pointing the single shared URL at it silently stalled index updates while curation hummed along. Now embedding keeps its server and curation gets the fast one: the settings status line and the model dropdown both follow whichever server curation will actually hit.

### Changed
- **Settings are grouped by what they actually control.** The first section is now called **Embedding & indexing** (it was "Quick setup") and its URL field says **Embedding server** — no more guessing which server that generic "Server URL" meant. **API format** moved into the AI curation section: it only ever governed how the plugin talks to the LLM, never embedding, so it now lives next to the things it affects (and mobile, which has no LLM features, no longer shows it at all). The two model dropdowns each ask the right server in the right protocol for their list, and the setup wizard button sits at the end of the AI curation section, still available with curation switched off.

### Fixed
- **Reasoning models no longer write their thinking into your notes.** Some models "think out loud" before answering, and OpenAI-compatible servers (mlx_lm.server, LM Studio, and the like) pass that thinking through as markers wrapped around the real answer — `<think>…</think>` from Qwen-family models, channel markers from gpt-oss. AI curation took the whole string at face value: reading it as JSON failed, and the last-resort fallback quietly wrote the first 200 characters of marker text into the note's `description`. No error, no notice — you only found out by looking at the note. The plugin now strips the reasoning wrapper before reading the answer, for note descriptions and MOC naming alike, and it is careful about it: a clean answer that merely *mentions* these markers in its text passes through untouched. If the model ran out of tokens mid-thought and never got to an answer, curation now reports a failure for that note instead of writing garbage. Ollama users were never affected — Ollama keeps the thinking in a separate field the plugin never reads. The practical upshot: gpt-oss-20b served by `mlx_lm.server` now works as a curation model, and it is fast — on a 133-note test vault, a full curation pass took 7 minutes there versus 49 for the same model on Ollama.
- **AI curation no longer refuses a working OpenAI-compatible server.** Before starting, curation pinged the server's root URL and demanded a 200 — which Ollama happens to answer, but servers like `mlx_lm.server` answer 404 there while being perfectly reachable at `/v1/*`. You'd see "Cannot connect" against a server that was up. The pre-flight now speaks whichever protocol you configured, using the same probe the settings page already uses — so the settings page and the actual run can no longer disagree about the same server.
- **Tags returned as one string are no longer dropped.** Some models answer with `"tags": "a b c"` instead of a JSON array (measured: Qwen3.5-4B, 4 notes out of 15). Those tags used to vanish entirely; they are now split on spaces and commas and go through the exact same cleanup as tags that arrive as an array.
- **A reply the plugin couldn't parse can no longer smuggle invisible characters into a note.** When a model answered with something that wasn't valid JSON (a refusal, a chatty aside, malformed output), the last-resort path wrote that text into the note's `description` without the control-character and invisible-character scrubbing every other path applies. Now all three paths scrub identically, so ANSI escapes, NUL/carriage-return, and zero-width/tag code points can't reach your frontmatter that way.
- **The server-address guard now also covers IPv4-mapped IPv6.** The check that refuses to point a server field at cloud-metadata / link-local addresses (e.g. `169.254.169.254`) missed the IPv6-mapped spelling of the same address (`[::ffff:169.254.169.254]`); it now decodes and blocks that form too. Both the embedding server and the new AI curation server field run through the same guard.

## 1.5.2 — 2026-08-21

### Fixed
- **An edit that never made it into the index is now picked up at the next launch.** Editing a note and closing Obsidian a second later dropped that note's index update: the update waits two seconds to avoid re-indexing every keystroke, and shutting down cancelled the wait. Nothing looked for it afterwards either, so the note stayed unsearchable until you happened to run **Update index** by hand. Startup now compares the index against your notes and quietly catches up the ones that changed — including notes edited while Obsidian wasn't running at all, through a sync client or git. If a lot changed at once (more than twenty), it says so and leaves the work to a deliberate **Update index** rather than making you wait at launch.
- **The index on disk now really matches what the plugin just did.** Saving the index worked like this: if a write was already on its way out, a second request to save simply waited for that one and reported success — but those bytes were captured when the earlier write started, so anything done in between never reached the file. Any indexing pass touches far more than the threshold that starts a background write, which means a **Rebuild index** or **Update index** could finish, announce success, and leave the tail of its work in memory only. Two consequences, both silent: a phone syncing that file got an index missing the newest part, and disabling the plugin could drop those changes entirely (the farewell write checked a counter that the earlier write had already cleared). Saving now tracks which version of the index is actually on disk, so finishing a save means your state is in the file — and it still writes no more often than before.
- **Notes you delete outside Obsidian no longer haunt your search results** (#13, reported by @tvtjr). Deleting a note or folder through a sync client, git, or your file manager while Obsidian is closed leaves no trace the plugin can react to — no delete event ever fires — and a normal launch never checked. The index kept those paths and kept returning them, and clicking one did nothing at all, until you happened to run **Update index** or **Rebuild index** by hand. Startup now checks the index against your vault and drops the entries whose file is gone, telling you how many it cleaned. Two related holes closed with it: results are filtered against what actually exists — search, Find Similar, and current-note Discover alike, so a stale entry can never take a real result's place (nor become a dead node in a generated relation graph) even before the index catches up — and both **Update index** and **Rebuild index** now re-check at the end of their run, which is where a note deleted *while* it was indexing used to slip through. The startup check refuses to act when most of the index looks missing at once, which is far more likely to mean the vault had not finished loading than that you deleted everything; it says so and leaves the index alone rather than emptying it. Notes you merely excluded in settings are untouched by the startup check — only the file being gone counts.

## 1.5.1 — 2026-08-20

### Added
- **Export search results to a Canvas.** The sidebar's Search tab has a new **Export results to Canvas** button: your current results land on an editable Obsidian Canvas with the query itself in the middle, the top 12 results radiating out, and every edge labeled with that result's relevance score. Where the relation graph maps one note's neighborhood, this maps one search's result space — a good query becomes a working board in one click. Cold results stay cyan and the existing edge colors keep their meanings (green here is relevance to the query; it is never "already linked" or "not yet linked"). Past 12 results a notice says exactly how many were left out, and each run writes a fresh timestamped `.canvas` into the relation-graph folder, so nothing you edited is ever overwritten. Works on mobile too; tablets are the sweet spot for editing the canvas afterwards.

### Fixed
- **Index updates from the last few seconds before you quit are no longer lost.** Closing Obsidian (or disabling the plugin) within 30 seconds of editing a note used to discard that note's index update: the farewell write inside the store's shutdown path set its "closed" flag before calling the writer, and the writer refuses to run once that flag is set, so it had always been dead code. The write now happens before the flag goes up, and shutdown also waits for any write already in progress instead of closing the database out from under it. Nothing was ever corrupted by this — the next **Update index** repaired it via modification times — but the repair is no longer needed.
- **A MOC generated from a search is now named after the query its results belong to.** Typing a new query while the previous results were still on screen could name the MOC after the half-typed text. Both the new canvas export and MOC generation now read one snapshot of the query and its results, taken at the moment the results land.

## 1.5.0 — 2026-08-06

The mobile release: your desktop builds the index, your phone searches it.

### Added
- **Mobile support (phones & tablets).** `isDesktopOnly` is gone. The index your desktop already maintains syncs with the vault (iCloud / Obsidian Sync / Syncthing — no setup), and mobile reads it strictly **read-only**: a single writer means no sync conflicts, ever. Available on mobile: search (keyword + fuzzy title; semantic too when the embedding endpoint points at a remote server), Find Similar, both Discover modes, dismissing suggestions, and relation graph / semantic path generation (best on tablets). Desktop-only: building/updating the index, AI curation, MOC generation, purple-edge promotion.
- **Query-intent loading.** On mobile nothing heavy runs at startup — the index loads when you first open the search panel or run a query command, with a visible loading state, a retry button on failure, and a size guard that politely refuses indexes over 300 MB instead of crashing the app. The settings page becomes a mobile-specific view: index status card with freshness timestamp, a **Reload index** button (for after a desktop rebuild), remote-endpoint fields with a `localhost` warning, query parameters, and the hidden-suggestions manager.
- **Visible semantic degradation (desktop too).** If the semantic leg fails mid-query (endpoint down, provider hiccup), results no longer vanish into a blanket "Search failed" — keyword + fuzzy results still arrive and the status line says semantic search is temporarily unavailable.

### Notes
- Notes written on your phone appear in search after your desktop has indexed them (the settings card shows when that last happened).
- Obsidian's minimum version stays 1.7.2.

## 1.4.7 — 2026-08-06

### Added
- **Simplified Chinese (zh-CN) interface** (#10, contributed by @woheme). The plugin previously mapped every `zh*` locale to Traditional Chinese. It now ships a dedicated Simplified Chinese locale (mainland wording: 服务器 / 文件夹 / 搜索 / 默认 / 语义, etc.) and `getLocale()` distinguishes Simplified (`zh-cn`, `zh-sg`, `zh-hans`) from Traditional (`zh-tw`, `zh-hk`, `zh-hant`). The Simplified locale's AI-curation prompts (description / MOC naming) also request Simplified-Chinese output.
- **Programmatic search entrypoint** (#9, contributed by @woheme). The plugin instance now exposes a public `search(query)` method that runs the full hybrid search (BM25 + semantic + fuzzy title, RRF-fused) and returns the ranked results — so the Obsidian CLI (`obsidian eval`) and external scripts/agents can query the vault semantically without the GUI:
  ```bash
  obsidian eval code="app.plugins.plugins['vault-curate'].search('query').then(r=>JSON.stringify(r))"
  ```
  Pure addition; no change to existing behavior. Accepts an optional `{ scope }` (`"hot"` / `"cold"` / `"all"`) which defaults to `"all"` — programmatic callers expect the whole vault, independent of the GUI's configured default scope. Throws on invalid arguments (non-string query, unknown scope) and when the backend isn't ready yet, so scripts can tell those apart from "no matches" (the CLI always exits 0).

### Docs
- README (EN/zh-TW) gains a **Scripting & agents (Obsidian CLI)** reference section and a community-downloads badge.

## 1.4.6 — 2026-07-30

### Fixed
- **Modifier clicks now work on search results** (issue #8). Every place a result opens a note — the sidebar rows (Search / Discover / Global Discover), the quick-search modal, and the hidden-suggestions list — now honors Obsidian's standard conventions: Cmd/Ctrl+click opens in a new tab, Cmd/Ctrl+Alt+click in a split, Cmd/Ctrl+Alt+Shift+click in a new window. Middle-click opens a sidebar result in a new tab. The quick-search modal picked up a `ctrl/⌘ ↵` hint in its instruction bar.

## 1.4.5 — 2026-07-30

The "say no, and never freeze" release: suggestions you reject finally stay rejected, and the semantic-path graph now builds in the background — the bigger your vault grows, the more this matters.

### Added
- **Don't suggest this again.** Every suggestion row (Find Similar, current-note Discover, global Discover) grows a hover **✕**; the relation graph's purple pairs get a per-row *Don't suggest* button inside the promote dialog. A dismissed pair vanishes from all suggestion surfaces — the freed slot is refilled by the next candidate, so rejecting never shrinks your results. Dismissals survive renames (including whole-folder renames), file deletions clean themselves up, and index rebuilds / provider switches can't touch them (they live in `data.json`, and sync across devices with it). Review and restore anything under Settings → Advanced → **Hidden suggestions** — each entry links back to the note and has a copy-path button.
- **Semantic-path graph builds in a background worker.** The k-NN graph build (~4s at 2.5k notes, quadratic beyond) no longer freezes the UI: it runs in a Web Worker with a live progress notice and a **Cancel** button, and the result is bit-identical to the old in-place build. After the first build, editing a note updates the graph **incrementally in milliseconds** instead of throwing it away — repeat path queries stay instant even while you keep writing. The graph self-heals with a full background rebuild once enough notes have changed, and any index operation the maintainer didn't see (bulk rebuild, provider switch) safely falls back to one fresh build. If the worker can't start, the old main-thread build still works as a fallback.

### Fixed
- **Deleted and renamed notes no longer leave orphan chunks in the index.** The schema's `ON DELETE CASCADE` never fired under sql.js, so deletions leaked stale chunk rows into search results; chunks are now deleted explicitly and a one-time startup sweep prunes any orphans already accumulated.
- **Renaming a note fully carries its graph state along** — the old path no longer lingers as a ghost node in the semantic graph.

### Notes
- Known limitation: purple-edge pairs on a relation graph can only be dismissed from the promote dialog (Obsidian's canvas exposes no public edge-interaction API).
- Dismissals are deliberately *not* applied to semantic paths — a path query is a question you ask, not a suggestion the plugin makes.
- Hardening from four independent review tracks on top of the per-change reviews: worker cancellation races, revision backstops, storm-load cost, store-audit sweep.

## 1.4.0 — 2026-07-25

The close-the-loop release. It started from a thoughtful review on the Obsidian forum (#114527) and grew through several rounds of dogfooding: purple edges can now become real links, Hot/Cold measures what it claims to measure, and both Discover surfaces were rebuilt around what you are actually working on.

### Added
- **Apply purple edges as wikilinks.** Right-click a generated `.canvas` (or run `Apply purple edges as wikilinks`) → a checkbox dialog lists every purple (semantically-close-but-unlinked) edge, grouped by source note, with Cmd/Ctrl+hover native page previews. Checked pairs are written into the notes' **Related** section as real wikilinks — both notes by default, source-only via a toggle — and the edges turn gray with direction arrows on the spot. Nothing is written unchecked: the tool suggests, you decide. New settings: *Related section heading* (follows the interface language) and *Bidirectional promotion*. Accepted suggestions never come back as suggestions — the next graph draws them as real links.
- **Keyword-aware related notes.** Find Similar, the relation graph, and current-note Discover now fuse the note's frontmatter tags (as a BM25 keyword signal) with semantic similarity via RRF — notes that merely share your *writing style* stop crowding out notes that share the *topic*. Pure-vector behavior is the automatic fallback (no tags, cold index), and the fusion can only re-rank candidates that already passed the similarity threshold, so it can never do worse than before.
- **Global Discover rebuilt around your recent focus.** "Related to your thinking" now means: the notes you recently edited or created (the plugin's own batch writes are excluded), their curated topic tags (structural tags filtered out by document frequency), and their vector centroid. Results are grouped by top-level folder — each group surfaces its own best forgotten notes, so a large dialogue archive can no longer bury your note gems. It is also roughly an order of magnitude faster: the old all-pairs Hot×Cold scan is gone.

### Changed
- **Hot/Cold now counts edits, not just creation date.** Any edit — even a character typed and then deleted — is a deliberate judgment about a note and re-heats it. Merely *opening* a note deliberately does not (Discover would otherwise whitewash every Cold note it surfaces). The plugin's own batch writes (description generation) no longer re-heat notes.
- **Tiers derive live at query time.** Aging across the Hot-window boundary fires no file event, so stored tiers drifted stale; tiers are now computed fresh per query. Changing *Hot window (days)* applies instantly — the settings stats panel follows live, no re-index needed.
- **Current-note Discover ranks purely by relatedness.** Cold notes keep their ❄️ mark but no longer jump the queue; dedicated cold mining lives in Global Discover.
- The BM25 keyword index now warms in the background in time slices — it is never built on the open-a-note path, and rebuilds itself automatically after edits.

### Notes
- The first full rebuild right after a major OS update can be much slower than usual (the system is busy reindexing itself); it is transient and resolves on its own.
- Hardening from six independent review rounds: NaN-score guards, tamper-proof settings, per-run cancellation for global sweeps, unload-safe background builds.
- Thanks to gauthierae on the Obsidian forum — this release is a direct answer to their review.

## 1.3.1 — 2026-07-20

Positioning & docs. No functional changes.

### Changed
- **Store description and README rewritten around the find → connect → rediscover loop.** The plugin is a local-first second brain — semantic search *plus* a relation graph / semantic paths that reveal unlinked connections *plus* Hot/Cold rediscovery of forgotten notes — not just Chinese search. Chinese/CJK stays a highlighted strength (with a note that other languages can switch to Ollama/OpenAI), and the store description now carries the keywords people actually search for (semantic search, related notes, relation graph, rediscover, second brain) so the plugin is findable.

## 1.3.0 — 2026-07-20

Relation-graph release. Both features grew out of community requests on the Chinese Obsidian forum (forum-zh #61655): connect any two notes through their semantic stepping stones, and grow an existing graph in place.

### Added
- **Semantic path (Canvas).** Pick a destination note and get the chain that connects it to the active note: a widest-path (bottleneck) search over an on-demand semantic k-NN graph — the chain is judged by its *weakest* hop, so one far-fetched link can't be papered over by strong ones. Output is a left-to-right editable Canvas: endpoints green, intermediate nodes tier-colored, every hop labeled with its similarity, un-linked hops purple (same encoding as the relation graph). Entry points: command palette `Generate semantic path (Canvas)` or right-click **VC: Generate semantic path**.
- **Honest "not connected" verdicts.** When the best chain's weakest hop falls below the graph's own 45th-percentile edge similarity, you get a notice with both numbers instead of a misleading chain. The threshold is percentile-anchored to each vault's/model's own score distribution, so it holds across embedding providers.
- **Expand in this graph.** Right-click any node inside a generated canvas → **VC: Expand in this graph** appends that note's semantic neighborhood *into the same canvas* (atomic read-modify-write; your layout edits are preserved — verified against Obsidian's canvas autosave). New nodes slot into free space around the clicked node; neighbors already on the canvas get a connecting edge instead of a duplicate node; a note pointed at by 2+ edges turns **orange** — several expansions independently converged on it. User-applied colors are never overwritten.
- The k-NN graph is memoized per index revision: repeat path queries skip the build entirely (first build ~4s on a 2,500-note vault; an estimate is shown for large vaults).

### Notes
- The k-NN graph applies the same-folder cap (default 3) per node, so template siblings don't crowd out cross-folder connections — chains route through meaningful bridges.
- Corrupted (NaN) embeddings are excluded from the graph at three layers (build, path search, threshold), so one bad note can't silently break verdicts.
- Known limitation: cyan and orange are also user-pickable Canvas palette colors; nodes hand-painted in exactly those two shades are indistinguishable from tool markings and may be repainted by hub detection.
- Worker-izing the first graph build (for 10k-note vaults) is on the backlog together with the BM25 index worker.

## 1.2.2 — 2026-07-18

Retrieval-quality release (plus the 1.2.0 audit compliance fixes, folded in unreleased).

### Changed
- **Find similar / relation graph now cap same-folder results** (hidden setting `sameFolderCap`, default 3, 0 disables). Template siblings live in the same folder and — once generic "hub" notes stopped crowding the list — tended to refill it; the cap hands those slots to the note's actual related content instead. Topic folders are unaffected in practice (the cap only bites when 4+ same-folder notes out-rank everything else).
- **Embedding input is converted Traditional→Simplified Chinese before encoding.** bge-small-zh is trained predominantly on Simplified Chinese; converting only the embedding input (a bundled 4,105-entry character table — stored text, keyword search, snippets, and the description generator all stay Traditional) moves vectors into the model's best-trained token space. Measured on a 2,500-note Traditional-Chinese vault: true positives hold or improve while unrelated "hub" notes drop 3-4x in rank. Queries convert through the same table, so both sides always share one space. Simplified-Chinese vaults are unaffected (conversion is a no-op).
- Upgrading triggers a one-time re-embed of CJK-bearing notes (effectively the whole index on a Chinese vault — the standard progress notice shows; interrupting is safe and resumes on next launch).
- Settings tab now builds its multi-line provider description with Obsidian's `createFragment`/`createEl` helpers instead of bare `document.createElement` (obsidianmd/prefer-create-el, 4 sites).
- Typed-array construction in the BM25 index build uses `new Array<string>(n)` — resolves one unsafe-`any` assignment warning.

### Notes
- A Taiwan-phrase mapping layer (e.g. 記憶體→内存) was evaluated and deliberately excluded: on a terminology-consistent vault both query and index convert identically, and benchmarks across person/tech/finance/church note groups showed no measurable gain over character-level conversion. May revisit as an opt-in if mixed-terminology vaults surface in the community.
- The Dashboard's remaining recommendations stay as previously disclosed: vault enumeration (required for index build, scopable via `excludePatterns`), extra `*.wasm` release files (fetched once, cached), and the `PluginSettingTab.display` deprecation (adopting `getSettingDefinitions` would raise `minAppVersion` above 1.7.2 and drop users on 1.7–1.12).
- The 1.2.0 audit also reported attestation verification errors for `main.js`/`styles.css`; `gh attestation verify` passes both against this repository (single attestation for `main.js` from the release workflow at the tagged commit), so provenance is intact on GitHub's side.

## 1.2.0 — 2026-07-17

Search-quality release. Template-heavy notes (person cards, log templates) no longer crowd *Find similar* / Discover / relation-graph results with their template siblings — the genuinely related content now surfaces. Driven by a real-vault case where a person card's own conversation file ranked #10 behind nine sibling cards; after this release it ranks #1.

### Fixed
- **Long notes were systematically under-scored.** Note-level vectors are mean-pooled from chunk vectors without re-normalization, so multi-chunk notes had norm < 1 while rankers assumed unit vectors (dot = cosine). Vectors are now L2-normalized at the read boundary. This alone moved the dogfood case's target conversation from rank #10 to #1 — expect similarity results to change (for the better) across the vault.

### Changed
- **Embedding input is denoised.** Markdown structure symbols (table borders/divider rows, block/bar characters like `█▃▅`, middle-dot runs) are stripped from the text fed to the embedding model. Shared template symbols dominated note-to-note cosine for templated notes. Stored chunk text is untouched — keyword search and snippets are unaffected. Single middle dots (CJK name separators, e.g. 趙·雲) are preserved.
- **Note ranking vector now blends the frontmatter `description`.** `noteVec = normalize(0.5·desc + 0.5·body)` when a description (≥10 chars) exists; body-only otherwise. A semantic description pins *who/what the note is about*, which plain body text can't when bodies share a template. Blend weight is tunable via `descWeight` in `data.json` (no UI control on purpose).
- **Description generator sees content, not template.** Sampling now denoises first and takes head 1200 + tail 800 chars (personal content in templated notes tends to live at the end), and the prompt forbids describing the note's format/structure. Previously the LLM described the template ("contains statistics tables…") for exactly the notes that needed a semantic description most.

### Performance
- **Keyword (BM25) search is now ~1000x faster on large vaults.** Previously every search re-tokenized the entire corpus and scored every document (~2s per query at 10k chunks — long-standing debt predating this release). BM25 now runs over a prebuilt compact inverted index (typed-array postings, ~45MB for a 1M-term vocabulary): measured 2,000ms → under 1ms per query on a 2,500-note vault. The index builds once at the end of an indexing pass (or lazily on the first search of a session, ~3s) and rebuilds automatically after edits. Ranking output is byte-identical to the previous implementation (pinned by equivalence tests).

### Added
- **Descriptions are keyword-searchable.** Each note's `description` joins the BM25 pool as a virtual document — terms that appear only in the description now hit in search.
- **Zero-effort upgrade.** First launch after upgrading runs a one-time incremental pass: only notes containing strippable symbols are re-embedded (16% of the dogfood vault, not a full rebuild), and existing descriptions get their embeddings backfilled (descriptions only — seconds per thousand notes). A progress notice shows while this runs; interrupting is safe (it resumes on next launch).

### Notes
- Hidden settings: `descWeight` (default 0.5, validated by a two-sided boundary scan — higher values start sacrificing true positives) and `minDescChars` (default 10).
- Remaining topic-level neighbors (people who discuss the same subjects) are a semantic-resolution limit of the built-in model; a larger embedding model via the Ollama/OpenAI provider raises that ceiling at the cost of speed.

## 1.1.1 — 2026-07-07

Audit compliance patch — addresses type-safety warnings raised by the Obsidian Developer Dashboard on the 1.1.0 audit. No behaviour changes.

### Changed
- Frontmatter access now uses type annotations instead of type assertions (`indexer.ts`, `main.ts`, `search-view.ts`) — resolves one unsafe-`any` assignment and four unnecessary-assertion warnings.
- A vault `rename` event handler now explicitly `void`s its async re-index call (floating-promise warning).
- Removed redundant type assertions in `types.ts` (settings default) and `workers/embeddingWorker.ts` (transformers.js pipeline options) — current typings accept the literals directly. Type-level only; emitted JS is identical.

### Notes
- The Dashboard's remaining recommendations are intentional and already disclosed in the README: vault enumeration (required for index build, scopable via `excludePatterns`) and extra release files (`*.wasm` fetched once at first run and cached). The `PluginSettingTab.display` deprecation (Obsidian 1.13+) is deferred — migrating to `getSettingDefinitions` would raise `minAppVersion` from 1.7.2 and drop users on 1.7–1.12.

## 1.1.0 — 2026-07-07

New feature, from forum-zh thread #61655 community feedback.

### Added
- **Relation graph (Canvas)**. Generate an editable Obsidian Canvas around any note: center note plus its top-K semantic neighbors laid out radially, every edge labeled with its similarity score. Purple edges mark notes that are semantically close but not yet wikilinked — connections the native graph view can't surface; gray edges (with direction arrows) mark existing wikilinks; cyan nodes mark Cold notes. Three entry points: command palette (`Generate relation graph (Canvas)`), file right-click (`VC: Generate relation graph`), and a **Graph** button on the Discover sidebar (targets the pinned note when pinned). Right-click any node inside the generated canvas to expand one hop further.
- **Relation graph folder** setting (Advanced). Generated `.canvas` files are written to this folder (default `Vault Curate Canvases`; empty = vault root) with a timestamped filename — an edited graph is never overwritten by a later run.

### Notes
- Zero new dependencies; the graph is assembled from the existing note-level embedding index. Generation reuses the *Find similar notes* similarity pass, so it is instant even on large vaults.

## 1.0.4 — 2026-06-02

UX patch from forum-zh thread #61655 community feedback.

### Fixed
- **Duplicate-looking titles in result lists**. Template-generated notes that share the same `# H1` heading (a common pattern for clinical / journaling / log templates) previously all rendered with the same title in Search / Discover lists, making them indistinguishable. The H1 fallback now performs a collision check across the vault — H1s that appear in 2+ files automatically fall back to `file.basename` so each note remains visually unique. Frontmatter `title:` (when present) still wins unconditionally.

### Notes
- Existing indexes auto-migrate on the next **Update** — files whose stored title differs under the new rule are re-indexed transparently. No manual Rebuild required.

## 1.0.3 — 2026-05-21

Audit compliance patch — addresses three findings raised by the Obsidian Developer Dashboard auto-audit.

### Changed
- **Build**: esbuild now strips `require("node:fs")` and `require("node:crypto")` references from the bundled `sql.js` Emscripten output. Those branches are dead code in Obsidian's renderer process; removing the syntactic references resolves the Dashboard's "Direct Filesystem Access" warning without changing runtime behaviour.

### Docs
- README + README.zh-TW: added an "Audit disclosures" section explaining the remaining audit findings — vault enumeration (necessary for indexing; user-scopable via `excludePatterns`), and `new Function` inside the bundled `@huggingface/transformers` (model-loading internals only; Vault Curate's own source contains zero `eval` / `new Function`).

## 1.0.2 — 2026-05-21

UX patch from community feedback (forum-zh thread #61655) + own dogfood.

### Fixed
- LLM model dropdown stuck on "Loading..." when using built-in WebGPU embedding + AI curation. The dropdown now correctly fetches Ollama models even when the embedding provider is set to `wasm`. ([#7](https://github.com/notoriouslab/vault-curate/issues/7))

### Added
- **Hover preview** integration for Search and Discover result items. Holding Cmd/Ctrl while hovering a result now shows Obsidian's native Page Preview popup, same as for `[[wikilinks]]`. Registers as a hover source so it can be toggled in Settings → Core plugins → Page preview. ([#6](https://github.com/notoriouslab/vault-curate/issues/6))
- **Pin Discover** sidebar to lock against active-file switching. Click the 📌 button in the Discover toolbar to keep the current note's discovery context visible while you click through to peek at results. Auto-unpins on file delete or when switching to Global mode; rename-aware. ([#6](https://github.com/notoriouslab/vault-curate/issues/6))

### i18n
- 5 new strings for the pin feature (English + Traditional Chinese)

---

Earlier versions: see [GitHub releases](https://github.com/notoriouslab/vault-curate/releases).
