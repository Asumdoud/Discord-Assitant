import { verifyKey } from "discord-interactions";
import { getCommand } from "./commands/index.js";

const jsonResponse = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8" },
  });

export default {
  async fetch(request, env, ctx) {
    if (request.method !== "POST") {
      return new Response("Method Not Allowed", { status: 405 });
    }

    const signature = request.headers.get("X-Signature-Ed25519");
    const timestamp = request.headers.get("X-Signature-Timestamp");
    if (!signature || !timestamp || !env.DISCORD_PUBLIC_KEY) {
      return new Response("Unauthorized", { status: 401 });
    }

    const body = await request.text();
    let verified = false;
    try {
      verified = await verifyKey(body, signature, timestamp, env.DISCORD_PUBLIC_KEY);
    } catch {
      verified = false;
    }
    if (!verified) {
      return new Response("Unauthorized", { status: 401 });
    }

    let interaction;
    try {
      interaction = JSON.parse(body);
    } catch {
      return new Response("Bad Request", { status: 400 });
    }

    if (interaction.type === 1) {
      return jsonResponse({ type: 1 });
    }

    if (interaction.type !== 2) {
      return new Response("Unsupported Interaction", { status: 400 });
    }

    const command = getCommand(interaction.data?.name);
    if (!command) {
      return jsonResponse({
        type: 4,
        data: { content: "That command is not available.", flags: 64 },
      });
    }

    try {
      return await command.handler(interaction, env, ctx);
    } catch {
      return jsonResponse({
        type: 4,
        data: { content: "The command could not be started. Please try again.", flags: 64 },
      });
    }
  },
};
