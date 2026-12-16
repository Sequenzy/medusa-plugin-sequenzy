import { describe, expect, test } from "bun:test";
import { SequenzyNotificationProviderService } from "../src/providers/sequenzy/service.js";

describe("medusa-plugin-sequenzy", () => {
  test("validates api_key option", () => {
    expect(() => SequenzyNotificationProviderService.validateOptions({})).toThrow(/api_key/);
  });

  test("sends mapped template slug with variables and idempotency key", async () => {
    let captured: { url: string; init: RequestInit; body: Record<string, unknown> } | undefined;
    const mockFetch = (async (url: string | URL | Request, init?: RequestInit) => {
      captured = { url: String(url), init: init!, body: JSON.parse(String(init?.body)) };
      return new Response(JSON.stringify({ success: true, emailSendId: "send_medusa_1" }), { status: 200 });
    }) as typeof fetch;

    const svc = new SequenzyNotificationProviderService(
      {},
      {
        api_key: "sq_test_key",
        from: "Store <orders@example.com>",
        template_map: { "order.placed": "order-confirmation" },
        fetch: mockFetch,
      }
    );

    const result = await svc.send({
      to: "buyer@example.com",
      channel: "email",
      template: "order.placed",
      data: { orderId: "ord_123", total: "$49.00" },
      idempotency_key: "ord_123_placed",
    });

    expect(result).toEqual({ id: "send_medusa_1" });
    expect(captured?.url).toBe("https://api.sequenzy.com/api/v1/transactional/send");
    expect((captured?.init.headers as Record<string, string>)["Idempotency-Key"]).toBe("ord_123_placed");
    expect(captured?.init.redirect).toBe("error");
    expect(captured?.body).toEqual({
      to: "buyer@example.com",
      from: "Store <orders@example.com>",
      slug: "order-confirmation",
      variables: { orderId: "ord_123", total: "$49.00" },
    });
  });

  test("sends inline escaped text content and rejects missing emailSendId receipt", async () => {
    const bodies: Array<Record<string, unknown>> = [];
    const mockFetch = (async (_url: string | URL | Request, init?: RequestInit) => {
      bodies.push(JSON.parse(String(init?.body)));
      return new Response(JSON.stringify({ success: true }), { status: 200 });
    }) as typeof fetch;

    const svc = new SequenzyNotificationProviderService({}, { api_key: "sq_test_key", fetch: mockFetch });
    await expect(
      svc.send({
        to: "buyer@example.com",
        channel: "email",
        template: "custom",
        content: { subject: "Receipt", text: "Order <123>" },
      })
    ).rejects.toThrow(/missing emailSendId/);

    expect(bodies[0]?.body).toBe("<pre>Order &lt;123&gt;</pre>");
  });
});
