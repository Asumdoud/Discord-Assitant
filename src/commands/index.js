import certify from "./certify.js";

const commands = new Map([[certify.definition.name, certify]]);

export const commandDefinitions = [...commands.values()].map(({ definition }) => definition);

export const getCommand = (name) => commands.get(name);
