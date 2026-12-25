import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { Blockchain } from "./blockchain.js";
import type { Block } from "./block.js";

interface StoredChain {
  schemaVersion: 1;
  chain: Block[];
}

export async function loadBlockchain(filePath = ".zcoin/chain.json"): Promise<Blockchain> {
  let raw: string;
  try {
    raw = await readFile(filePath, "utf8");
  } catch (error) {
    if (isMissingFile(error)) return new Blockchain();
    throw error;
  }

  let stored: unknown;
  try {
    stored = JSON.parse(raw);
  } catch {
    throw new Error("Blockchain storage file is not valid JSON.");
  }

  if (
    typeof stored !== "object" ||
    stored === null ||
    !("schemaVersion" in stored) ||
    stored.schemaVersion !== 1 ||
    !("chain" in stored) ||
    !Array.isArray(stored.chain)
  ) {
    throw new Error("Unsupported or malformed blockchain storage file.");
  }

  return Blockchain.fromBlocks(stored.chain as Block[]);
}

/** Writes to a temporary file and renames it so a crash cannot leave half a JSON file. */
export async function saveBlockchain(
  blockchain: Blockchain,
  filePath = ".zcoin/chain.json"
): Promise<void> {
  if (!blockchain.validateChain()) {
    throw new Error("Refusing to persist a chain that fails consensus validation.");
  }

  const stored: StoredChain = {
    schemaVersion: 1,
    chain: blockchain.chain
  };
  const directory = dirname(filePath);
  const temporaryPath = `${filePath}.tmp`;

  await mkdir(directory, { recursive: true });
  await writeFile(temporaryPath, JSON.stringify(stored, null, 2) + "\n", {
    encoding: "utf8",
    mode: 0o600
  });
  await rename(temporaryPath, filePath);
}

function isMissingFile(error: unknown): boolean {
  return typeof error === "object" && error !== null &&
    "code" in error && error.code === "ENOENT";
}
