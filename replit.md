# Patroparadax — Patro AI Assistant

Patro is a voice-first AI assistant mobile app (like Siri/Jarvis) that supports English and Telugu, built with Expo and backed by an Express API.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 8080)
- `pnpm --filter @workspace/patro run dev` — run the Expo mobile app
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- Required env: `OPENAI_API_KEY` — OpenAI API key for transcription, chat, and TTS

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Mobile: Expo (expo-router, expo-audio, expo-speech, expo-av)
- API: Express 5
- DB: PostgreSQL + Drizzle ORM
- AI: OpenAI (gpt-4o for chat, gpt-4o-mini-transcribe for STT, tts-1 for TTS)
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

- `artifacts/patro/` — Expo mobile app (screens, hooks, context, components)
- `artifacts/api-server/src/routes/patro.ts` — Patro AI routes (transcribe, text-chat, tts)
- `artifacts/patro/app/index.tsx` — Main home + voice session screen
- `artifacts/patro/hooks/useVoiceSession.ts` — VAD-based voice session (expo-audio)
- `artifacts/patro/hooks/useVoiceAssistant.ts` — Text chat + manual voice recording
- `artifacts/patro/context/PatroContext.tsx` — Conversation state, AsyncStorage persistence
- `artifacts/patro/utils/contactsHelper.ts` — Contact lookup & calling
- `lib/api-spec/openapi.yaml` — API contract source of truth

## Architecture decisions

- Voice session uses expo-audio's `useAudioRecorder` (single reusable native object) for VAD-based continuous listening — avoids "only one Recording object" errors on Android.
- Text-to-speech uses `expo-speech` (device TTS) for low latency; TTS route exists on server but app uses device speech.
- Contact commands are detected client-side and short-circuited before hitting the AI endpoint.
- Conversations are persisted entirely in AsyncStorage (no DB for chat history).
- Language auto-detection: system prompt instructs the model to match the user's language (English/Telugu/mixed).

## Product

- Voice assistant: tap mic → continuous VAD listening → transcribe → AI response → speak
- Text chat: toggle text input for typed messages
- Conversation history: stored locally, viewable in History screen
- Contacts: can look up and call/message contacts by name
- Settings: language preference (auto/English/Telugu), wake word toggle
- Multi-language: English and Telugu (తెలుగు) supported natively

## User preferences

- App name: Patroparadax / Patro
- Supports Telugu language responses
- Dark theme (#0a0a0a background)

## Gotchas

- `expo-speech` must be pinned to `~14.0.8` for Expo 54 compatibility
- Voice session uses expo-audio (NOT expo-av) for recording to avoid Android singleton issues
- API server uses `OPENAI_API_KEY` directly (not Replit AI integrations env vars)
- The `gpt-5.4` model name is Replit-specific; standard OpenAI API uses `gpt-4o`

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
