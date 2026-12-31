import { postCertification, editOriginalResponse } from "../services/appsScript.js";

const eventChoices = [
  "Cadet Exams",
  "Agent Exams",
  "Combat Trainings",
  "Riot Scenario Trainings",
  "Raid Scenario Trainings",
  "CDCZ Seminar",
  "Intern Seminar",
  "Test Escorting Seminar",
  "AHT",
];

const eventColumns = new Map(eventChoices.map((name, index) => [name, String.fromCharCode(69 + index)]));

export const definition = {
  name: "certify",
  description: "Record a certification for a server member.",
  options: [
    {
      type: 6,
      name: "user",
      description: "The user to certify.",
      required: true,
    },
    {
      type: 3,
      name: "event",
      description: "The certification or training completed.",
      required: true,
      choices: eventChoices.map((name) => ({ name, value: name })),
    },
  ],
};

function optionValue(options, name) {
  return options?.find((option) => option.name === name)?.value;
}

function displayNameFor(interaction, userId) {
  const resolved = interaction.data?.resolved;
  const memberName = resolved?.members?.[userId]?.nick;
  if (typeof memberName === "string" && memberName.trim()) return memberName.trim();

  const user = resolved?.users?.[userId];
  for (const candidate of [user?.global_name, user?.username]) {
    if (typeof candidate === "string" && candidate.trim()) return candidate.trim();
  }
  return "";
}

function ephemeralMessage(content) {
  return { type: 4, data: { content, flags: 64 } };
}

function jsonResponse(body) {
  return new Response(JSON.stringify(body), {
    headers: { "content-type": "application/json; charset=utf-8" },
  });
}

export default {
  definition,
  async handler(interaction, env, ctx) {
    const userId = optionValue(interaction.data?.options, "user");
    const eventName = optionValue(interaction.data?.options, "event");
    const displayName = displayNameFor(interaction, userId);
    const eventColumn = eventColumns.get(eventName);

    if (!userId || !displayName || !eventColumn) {
      return ephemeralMessage("Select a valid user and certification event.");
    }
    if (!env.APPS_SCRIPT_URL || !env.WEBHOOK_SECRET || !env.DISCORD_APPLICATION_ID) {
      return ephemeralMessage("The certification service is not configured.");
    }

    const followUp = postCertification(env.APPS_SCRIPT_URL, env.WEBHOOK_SECRET, {
      displayName,
      eventColumn,
    })
      .then(async (result) => {
        if (!result?.ok || typeof result.cell !== "string") {
          throw new Error("Apps Script did not confirm the update");
        }
        await editOriginalResponse(
          env.DISCORD_APPLICATION_ID,
          interaction.token,
          `Certified ${result.username || displayName} for ${eventName} (Cell ${result.cell}).`,
        );
      })
      .catch(async () => {
        await editOriginalResponse(
          env.DISCORD_APPLICATION_ID,
          interaction.token,
          "Certification could not be recorded. Please try again or contact an administrator.",
        ).catch(() => {});
      });

    ctx.waitUntil(followUp);
    return jsonResponse({
      type: 5,
      data: { flags: 64 },
    });
  },
};
