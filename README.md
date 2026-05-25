# 🛡️ ContextGuard

**An AI-powered moderator copilot that turns low-effort help requests into structured, answerable threads — automatically.**

Built on [Reddit Devvit](https://developers.reddit.com/) for the [Devvit Hackathon].

---

## The problem

Reddit moderators of help-oriented subreddits face the same exhausting loop every day:

> _"My game crashes pls help"_
> _"It's not working"_
> _"How do I fix this"_

These posts:

- Lack a platform, version, log output, or repro steps.
- Sit in the feed for hours with no answers because helpers can't extract the missing context.
- Force mods to manually reply with the same boilerplate (_"please add more details"_), or remove and rely on the author to repost.

**The mod time tax is enormous, and the community experience is poor on both sides.**

## The solution

ContextGuard intercepts new posts at submission time, runs them through an LLM-style analyzer, and — when context is missing — quietly invites the author to fill in **a form whose fields are tailored to the exact type of post they wrote**.

The author submits the form. ContextGuard appends a clean, structured Markdown table to the post. Helpers now have everything they need at a glance. Mods never touched the thread.

```
   Post submitted
        │
        ▼
   ┌─────────────┐
   │  Analyzer   │   detects post type · scores quality · lists missing fields
   └─────────────┘
        │   passed                  │   failed
        ▼                           ▼
    Do nothing             Sticky comment with adaptive
                           form invitation
                                    │
                                    ▼
                            OP opens the form
                                    │
                                    ▼
                        Structured Markdown context
                            appended to thread
                                    │
                                    ▼
                       Dashboard stats update live
```

## What makes this submission special

- **Adaptive forms.** A tech-support post gets asked about platform, repro steps, and error logs. A how-to post gets asked about goal, prior attempts, and constraints. A bug report gets asked about environment and expected-vs-actual. **The form rewrites itself per post.**
- **Mod dashboard as a Devvit custom post — public stats, gated actions.** Drop a single dashboard post into your sub. Any visitor sees quality metrics, post-type distribution, resolution rate, and the top-contributor leaderboard. Moderators additionally see a `Mod view` badge plus per-post action buttons: filter by status tab (All / Awaiting / Resolved / Dismissed) and `Dismiss` any flagged post as a false positive — the warning comment is removed and the post is excluded from the awaiting queue.
- **LLM provider abstraction.** Ships with a deterministic rule-based provider for zero-config demos. Set `CONTEXTGUARD_CLAUDE_KEY` and it switches to Claude — no code changes, same output contract.
- **Built end-to-end on Devvit Web** (Hono server + React webview + Redis storage), not the legacy Blocks API.
- **Gamified community contribution.** Top contributors leaderboard turns "filling in context" into a tiny status signal.

## Architecture

```
contextguardapp/
├─ devvit.json                  ← triggers · menu · forms · scheduler · permissions
├─ src/
│  ├─ server/
│  │  ├─ index.ts               ← Hono app, routes mounted
│  │  ├─ core/
│  │  │  ├─ analyzer.ts         ← Rule-based post analysis (mock LLM)
│  │  │  ├─ form-builder.ts     ← Turns missing-field list → Devvit Form
│  │  │  ├─ post.ts             ← Creates the dashboard custom post
│  │  │  └─ llm/
│  │  │     ├─ types.ts         ← LlmProvider interface
│  │  │     ├─ mock-provider.ts ← Default: deterministic rules
│  │  │     ├─ claude-provider.ts ← Drop-in real Claude API client
│  │  │     └─ index.ts         ← Picks provider via env var
│  │  └─ routes/
│  │     ├─ triggers.ts         ← onPostSubmit → analyze · warn
│  │     ├─ menu.ts             ← "Add context to my post" → showForm
│  │     ├─ forms.ts            ← Form submit → render markdown · update stats
│  │     └─ api.ts              ← GET /api/dashboard (Redis-backed stats)
│  ├─ client/
│  │  ├─ splash.tsx             ← Inline-feed mini dashboard
│  │  ├─ game.tsx               ← Full expanded dashboard (quality ring, charts, lists)
│  │  └─ hooks/useDashboard.ts  ← Fetch + state
│  └─ shared/api.ts             ← End-to-end-typed dashboard response
└─ tools/                       ← Per-environment TypeScript configs
```

### Data model (Redis)

| Key                        | Type        | What it stores                                                        |
|----------------------------|-------------|-----------------------------------------------------------------------|
| `post:{postId}`            | Hash        | title · authorId · postType · qualityScore · status · missingFieldsJson · warning/contextCommentId |
| `posts:recent`             | Sorted Set  | postId → createdAt (powers the dashboard recent-posts list)            |
| `stats:counters`           | Sorted Set  | `passed` · `awaiting_context` · `context_added` counters               |
| `stats:contributors`       | Sorted Set  | authorId → number of contexts added (leaderboard)                      |
| `pendingContext:{userId}`  | String (TTL)| Bridges menu-click → form-submit so `context.postId` survives requests |

## Running locally

```bash
npm install
npm run dev
```

You'll be prompted for a playtest subreddit. The CLI will install ContextGuard there and open a live URL.

### Optional: real Claude API

```bash
export CONTEXTGUARD_CLAUDE_KEY=sk-ant-...
```

Then add `api.anthropic.com` to `permissions.http.domains` in `devvit.json`. The provider switch is automatic.

## Demo script (~90s)

1. **Open the dashboard.** Subreddit menu → `Create ContextGuard Dashboard`. The custom post appears with three counters at zero.
2. **Post a low-context request.** Title: _"My game crashes"_. Body: _"It just won't open, please help"_.
3. **Watch the bot react.** Within seconds: a distinguished sticky reply appears identifying it as a `tech support request` with quality score `0/100` and listing the three missing fields.
4. **Open the (...) menu on your post → Add context to my post.** A form opens with exactly those three questions (platform select, paragraph, paragraph) — not the form you'd get for a how-to or feedback post.
5. **Submit.** A second distinguished sticky comment appears with a clean Markdown table of your answers. Toast confirms.
6. **Return to the dashboard.** `Awaiting → 0`, `Resolved → 1`, `Resolution rate → 100%`, your username at the top of the contributor leaderboard. Switch to the **Awaiting** tab to see a focused triage view — any false positive can be cleared with the inline `Dismiss` button (visible to moderators only).

## Why moderators will install this

- **Zero ongoing mod work for the common case.** The bot speaks to the author, the author updates the post, the thread becomes answerable. Mods only intervene on edge cases.
- **A real mod surface, not just a stats wall.** Awaiting / Resolved / Dismissed tabs let mods triage at a glance, and a single `Dismiss` button takes any false positive out of the queue and cleans up the bot's warning comment in one click.
- **Drop-in.** One menu click installs the dashboard post. No config required — the analyzer ships with sensible defaults.
- **Community-positive.** No silent removals. Authors aren't punished, they're guided. The public leaderboard turns adding context into a small badge of honor.

## Commands

- `npm run dev` — Live playtest on your dev subreddit
- `npm run build` — Build client + server
- `npm run type-check` — Strict TS check across all packages
- `npm run lint` — ESLint
- `npm run deploy` — Upload a new app version
- `npm run launch` — Publish for review

## Tech stack

- **[Devvit Web](https://developers.reddit.com/)** — Reddit app platform (Hono server + Webview UI)
- **[React 19](https://react.dev/)** + **[Tailwind 4](https://tailwindcss.com/)** — Dashboard UI
- **[Hono](https://hono.dev/)** — Server-side routing
- **[Anthropic Claude](https://www.anthropic.com/) (optional)** — Real LLM provider for production
- **TypeScript** — Strict end-to-end

## License

BSD-3-Clause — see [LICENSE](LICENSE).
