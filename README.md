# n8n-nodes-minimax-h4

> **Watchlist notice: MiniMax H4 is unconfirmed.** MiniMax has not announced H4, and [Muapi](https://muapi.ai) has no H4 endpoint. No H4 specs, pricing or release date exist here. This package tracks the "MiniMax H4" keyword and works **today** against the live **MiniMax H3** endpoints on Muapi.

An n8n community node that generates video through [Muapi](https://muapi.ai). Landing page: [muapi.ai/minimax-h4](https://muapi.ai/minimax-h4). Live model page: [muapi.ai/minimax-h3](https://muapi.ai/minimax-h3).

## Endpoints

| Endpoint | Inputs |
| --- | --- |
| `minimax-h3-text-to-video` | prompt, aspect ratio, resolution, duration |
| `minimax-h3-image-to-video` | prompt, image URL, resolution, duration |
| `minimax-h3-reference-to-video` | prompt, reference images/videos (at least one) and optional audios, aspect ratio, resolution, duration |

Resolution is `2k`; duration is 5 to 15 seconds; aspect ratios are 21:9, 16:9, 4:3, 1:1, 3:4 and 9:16.

Operations: **Submit and Poll**, **Submit Task** (returns a request ID) and **Get Result**. Requests go to `POST https://api.muapi.ai/api/v1/<endpoint>` with an `x-api-key` header and are polled at `GET /api/v1/predictions/<request_id>/result`.

## Install

In n8n, open **Settings > Community Nodes > Install** and enter `n8n-nodes-minimax-h4` (once published). To build from source:

```bash
git clone <this repo>
cd n8n-nodes-minimax-h4
npm install
npm run build
```

Then link `dist` into your n8n custom nodes folder (`~/.n8n/custom`).

## Credentials

Create an API key at [muapi.ai/access-keys](https://muapi.ai/access-keys) and add it to the "MiniMax H4 (Muapi) API" credential.

## Related Projects

- [Anil-matcha/MiniMax-H3-API](https://github.com/Anil-matcha/MiniMax-H3-API)
- [Anil-matcha/minimax-h3-comfyui](https://github.com/Anil-matcha/minimax-h3-comfyui)
- [Anil-matcha/MiniMax-H4-API](https://github.com/Anil-matcha/MiniMax-H4-API)
- [Anil-matcha/minimax-h4-comfyui](https://github.com/Anil-matcha/minimax-h4-comfyui)
- [Anil-matcha/minimax-h4-mcp](https://github.com/Anil-matcha/minimax-h4-mcp)

## License

MIT
