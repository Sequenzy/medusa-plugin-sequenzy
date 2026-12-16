# medusa-plugin-sequenzy

Official [Sequenzy](https://sequenzy.com) Notification Module Provider for **Medusa v2**. Send order confirmations, shipping updates, password resets, and transactional emails via Sequenzy's HTTP API with zero extra runtime dependencies.

## Compatibility

- Medusa v2 (`@medusajs/framework ^2.0.0`, `@medusajs/medusa ^2.0.0`)
- Node.js 20+

## Installation

```bash
npm install medusa-plugin-sequenzy
```

Or install directly from GitHub until published to npm:

```bash
npm install github:Sequenzy/medusa-plugin-sequenzy
```

## Configuration

Register the provider under `@medusajs/medusa/notification` in `medusa-config.ts`:

```ts
import { defineConfig } from "@medusajs/framework/utils";

export default defineConfig({
  modules: [
    {
      resolve: "@medusajs/medusa/notification",
      options: {
        providers: [
          {
            resolve: "medusa-plugin-sequenzy/providers/sequenzy",
            id: "sequenzy",
            options: {
              channels: ["email"],
              api_key: process.env.SEQUENZY_API_KEY,
              from: "Store <orders@example.com>",
              template_map: {
                "order.placed": "order-confirmation",
              },
            },
          },
        ],
      },
    },
  ],
});
```

## Features

- Supports Sequenzy saved template slugs (`template` + `template_map` + `data` -> `variables`) as well as direct HTML/escaped-text `content`
- Base64 attachment forwarding (`filename`, `content`, `contentType`, `contentId`)
- `Idempotency-Key` header support
- Blocks HTTP redirects (`redirect: "error"`) and validates `success === true && emailSendId` receipts

## License

MIT
