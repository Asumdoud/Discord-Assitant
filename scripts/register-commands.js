import { commandDefinitions } from "../src/commands/index.js";

const applicationId = process.env.DISCORD_APPLICATION_ID;
const token = process.env.DISCORD_TOKEN;

if (!applicationId || !token) {
  throw new Error("Set DISCORD_APPLICATION_ID and DISCORD_TOKEN before registering commands.");
}

const commands = commandDefinitions.map((command) => ({
  ...command,
  integration_types: [1],
  contexts: [0, 1, 2],
}));

const response = await fetch(
  `https://discord.com/api/v10/applications/${encodeURIComponent(applicationId)}/commands`,
  {
    method: "PUT",
    headers: {
      authorization: `Bot ${token}`,
      "content-type": "application/json",
    },
    body: JSON.stringify(commands),
  },
);

if (!response.ok) {
  throw new Error(`Discord command registration failed (${response.status}): ${await response.text()}`);
}

console.log(`Registered ${commands.length} global command(s).`);
