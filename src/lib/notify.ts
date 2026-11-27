// Admin and customer notifications. PLACEHOLDER: logs only, until the seller picks
// the WhatsApp and email providers. The call sites are final; only this file changes.
export interface Notice {
  channel: "admin" | "customer";
  message: string;
}

export async function notify(notice: Notice): Promise<void> {
  console.info(`[notify:${notice.channel}] ${notice.message}`);
}
