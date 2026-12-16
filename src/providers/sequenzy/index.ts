import { SequenzyNotificationProviderService } from "./service.js";

export { SequenzyNotificationProviderService } from "./service.js";
export type {
  MedusaLogger,
  ProviderNotificationAttachment,
  ProviderSendNotificationDTO,
  ProviderSendNotificationResultsDTO,
  SequenzyNotificationOptions,
} from "./service.js";

/**
 * Medusa v2 ModuleProvider descriptor for `@medusajs/medusa/notification`.
 */
export default {
  services: [SequenzyNotificationProviderService],
};
