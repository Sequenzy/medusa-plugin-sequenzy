export const DEFAULT_BASE_URL = "https://api.sequenzy.com/api/v1";
export const DEFAULT_TIMEOUT_MS = 15_000;

export interface MedusaLogger {
  info?: (msg: string) => void;
  warn?: (msg: string) => void;
  error?: (msg: string) => void;
}

export interface SequenzyNotificationOptions {
  api_key: string;
  from?: string;
  reply_to?: string;
  base_url?: string;
  timeout_ms?: number;
  /** Optional map from Medusa notification template names to Sequenzy template slugs. */
  template_map?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
}

export interface ProviderNotificationAttachment {
  filename: string;
  content: string;
  content_type?: string;
  disposition?: string;
  id?: string;
}

export interface ProviderSendNotificationDTO {
  to: string;
  channel: string;
  template: string;
  data?: Record<string, unknown> | null;
  content?: {
    subject?: string;
    text?: string;
    html?: string;
  } | null;
  from?: string | null;
  attachments?: ProviderNotificationAttachment[] | null;
  idempotency_key?: string | null;
}

export interface ProviderSendNotificationResultsDTO {
  id: string;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Medusa v2 Notification Module Provider for Sequenzy.
 * Compatible with `@medusajs/framework`'s `AbstractNotificationProviderService` contract.
 */
export class SequenzyNotificationProviderService {
  static identifier = "sequenzy";

  protected logger_?: MedusaLogger;
  protected options_: SequenzyNotificationOptions;

  constructor(deps: { logger?: MedusaLogger } = {}, options: SequenzyNotificationOptions) {
    SequenzyNotificationProviderService.validateOptions(options as unknown as Record<string, unknown>);
    this.logger_ = deps.logger;
    this.options_ = options;
  }

  static validateOptions(options: Record<string, unknown>): void {
    if (!options || typeof options.api_key !== "string" || options.api_key.trim().length === 0) {
      throw new Error("Option `api_key` is required in the Sequenzy notification provider options.");
    }
  }

  async send(notification: ProviderSendNotificationDTO): Promise<ProviderSendNotificationResultsDTO> {
    if (!notification.to) {
      throw new Error("Sequenzy notification requires a `to` email address.");
    }

    const baseUrl = (this.options_.base_url || DEFAULT_BASE_URL).replace(/\/+$/, "");
    const timeoutMs = this.options_.timeout_ms ?? DEFAULT_TIMEOUT_MS;
    const fetchImpl = this.options_.fetch ?? globalThis.fetch;

    const payload: Record<string, unknown> = {
      to: notification.to,
    };

    const from = notification.from || this.options_.from;
    if (from) payload.from = from;
    if (this.options_.reply_to) payload.replyTo = this.options_.reply_to;

    const hasInlineContent = Boolean(notification.content?.html || notification.content?.text);
    if (hasInlineContent) {
      payload.subject = notification.content?.subject || notification.template || "Notification";
      payload.body = notification.content?.html
        ? notification.content.html
        : `<pre>${escapeHtml(notification.content?.text || "")}</pre>`;
      if (notification.data && Object.keys(notification.data).length > 0) {
        payload.variables = notification.data;
      }
    } else if (notification.template) {
      payload.slug = this.options_.template_map?.[notification.template] || notification.template;
      if (notification.data && Object.keys(notification.data).length > 0) {
        payload.variables = notification.data;
      }
    } else {
      throw new Error("Sequenzy notification requires either `template` or `content` (`html`/`text`).");
    }

    if (notification.attachments && notification.attachments.length > 0) {
      payload.attachments = notification.attachments.map((att) => ({
        filename: att.filename,
        content: att.content,
        ...(att.content_type ? { contentType: att.content_type } : {}),
        ...(att.id ? { contentId: att.id } : {}),
      }));
    }

    const headers: Record<string, string> = {
      Authorization: `Bearer ${this.options_.api_key.trim()}`,
      "Content-Type": "application/json",
      Accept: "application/json",
      "User-Agent": "medusa-plugin-sequenzy/1.0.0",
    };
    if (notification.idempotency_key) {
      headers["Idempotency-Key"] = notification.idempotency_key;
    }

    const res = await fetchImpl(`${baseUrl}/transactional/send`, {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
      redirect: "error",
      signal: AbortSignal.timeout(timeoutMs),
    });

    const rawBody = await res.text();
    let data: Record<string, unknown> | undefined;
    if (rawBody) {
      try {
        data = JSON.parse(rawBody) as Record<string, unknown>;
      } catch {
        // handled below
      }
    }

    if (!res.ok) {
      const detail = (data && (data.error || data.message)) || rawBody || `HTTP ${res.status}`;
      this.logger_?.error?.(`Sequenzy send failed (${res.status}): ${String(detail)}`);
      throw new Error(`Sequenzy API error (${res.status}): ${String(detail)}`);
    }

    if (data?.success !== true || typeof data?.emailSendId !== "string" || data.emailSendId.length === 0) {
      throw new Error("Sequenzy transactional send response missing emailSendId receipt");
    }

    return { id: data.emailSendId };
  }
}

export default SequenzyNotificationProviderService;
