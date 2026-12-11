# Terra

Terra is an English-language AI companion app. Explore photos, short films and companion stories. The floating navigation opens Explore, Contact, Call, Chat and Profile. Contact profiles link to their original portrait galleries, and private story replies go through the existing companion chat. Voice and avatar calls use the configured call provider.

The rooftop live room plays a looping film with shared guest presence, comments and hearts. Room activity is held in memory on one app instance. Comments expire after ten minutes. Profile photos, posts, saved items and personal stories stay in the visitor’s browser. Personal stories expire after 24 hours. Companion chat history is stored on the device only when enabled in session settings. Wallet shows its disconnected state until a wallet service is available.

## Run the app

Use Node.js 22 or newer. Run `node maya/server.mjs` or build the included Dockerfile. The default port is 8080. The application creates an anonymous session when a visitor opens a conversation. Same-origin session, chat and call endpoints have rate limits. Provider credentials stay on the server.

The twelve approved portraits live in the application volume at `/data/ruang-temu-photo-v1`. For a local installation, set `MAYA_CATALOG_DIR` to a directory containing that release’s portraits. `maya/catalog-manifest.json` lists the filenames, sizes and SHA-256 digests validated at startup. The catalog artwork and rendered product icons ship with the application.

- `QWEN_BASE_URL` points to the private llama.cpp endpoint serving the alias `maya-qwen`. Configure `QWEN_TOKEN` if the endpoint requires a token.
- `OPENAI_API_KEY` enables the live and realtime WebRTC providers. Supported browsers can alternatively use device speech recognition and synthesis with Qwen. Calls have a five-minute limit and request microphone permission when started.
- The legacy profile and gallery links resolve to their English routes. Existing on-device Maya conversations remain available on the same origin.

## Source references

The four references are pinned Git submodules. Clone the project with `git clone --single-branch --branch project/ai-companion --recurse-submodules https://github.com/9dbit/Sonic.git`. Use `git submodule update --init --recursive` after a branch update.

| Reference | Area | License |
| --- | --- | --- |
| [Agnai](companions/agnai) | Characters, roleplay and lorebooks | AGPL-3.0 |
| [HerAndHim](companions/herandhim) | Conversation memory and character selfies | AGPL-3.0 |
| [YuriOS](companions/yurios) | Memory, voice and avatars | Apache-2.0 |
| [LiveKit Agents](companions/livekit-agents) | Voice and video agents | Apache-2.0 |

Each submodule carries its own license and attribution. Models, assets and external services have their own terms.
