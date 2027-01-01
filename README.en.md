# Leaf Gallery

[中文](README.md)

A standalone, leaf-themed frontend for Lsky Pro+ **V3**, the self-hosted image host. It is built with Vue 3, Vite, Tailwind 4, Reka UI and TanStack Query, runs on Cloudflare Pages, and uses the accounts and data of your own Lsky site.

Demo: <https://lsky.css.sd>

## Features

- Upload by dragging, pasting or URL, with chunked uploads for large files and guest uploads
- Search, sorting, filtering by month, bulk actions, photo replacement, similar photos, view statistics and trash
- Albums, shares with access codes, public gallery and author profiles
- AI (3.2.0 or later, with an AI service configured in the V3 admin): suggested tags and file names, descriptions, text recognition, and a library assistant you can chat with
- English and Chinese interface, dark mode, mobile layout

Orders, tickets, account settings and the admin area open on your V3 site. Social sign-in and passkeys are tied to that site's domain and only work there.

## Deploy to Cloudflare Pages

You need a publicly reachable Lsky Pro+ V3 site. This project is developed against the 3.2.0 API. V2 is not supported.

1. Fork this repository.
2. Create a Pages project in the Cloudflare dashboard and connect the repository. Set the build command to `npm run build` and the output directory to `dist`.
3. Add the environment variable `LSKY_ORIGIN` with the address of your site, such as `https://img.example.com`.
4. Deploy. Redeploy after changing any environment variable.

| Variable | Required | Description |
|---|---|---|
| `LSKY_ORIGIN` | Yes | Address of your V3 site |
| `SITE_NAME` | No | Page title. Defaults to the name of your V3 site |
| `SITE_DESCRIPTION` | No | Description for search engines. The default is in Chinese |
| `LEAF_PROXY_KEY` | No | Shared key that lets your server trust the visitor's IP |

API requests are forwarded by Pages Functions, so your server sees Cloudflare's IP by default and rate limits group visitors together. With `LEAF_PROXY_KEY` set, requests carry `X-Leaf-Client-IP` and `X-Leaf-Key`. Check the key in your reverse proxy and only then trust the IP, otherwise anyone can forge it.

## Development

```bash
cp .env.example .env   # set your site address
npm install
npm run dev
npm run build          # type check and build
npm run api:sync       # regenerate API types from your site
```

Interface text is written as `t('Chinese text')`, with the English in `src/locales/en.ts`. The build fails if a translation is missing.

## License

[MIT](LICENSE). This is a third-party frontend and is not affiliated with Lsky Pro. It does not include the image host itself, which needs its own Lsky Pro+ license.
