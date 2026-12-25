import {
  createHash,
  generateKeyPairSync,
  sign as cryptoSign,
  verify as cryptoVerify,
  createPrivateKey,
  createPublicKey
} from "node:crypto";

export function sha256(data: string): string {
  return createHash("sha256").update(data).digest("hex");
}

export interface WalletKeys {
  publicKey: string;
  privateKey: string;
  address: string;
}

export function createWallet(): WalletKeys {
  const pair = generateKeyPairSync("ed25519");
  const publicKey = pair.publicKey.export({ type: "spki", format: "der" }).toString("base64");
  const privateKey = pair.privateKey.export({ type: "pkcs8", format: "pem" }).toString();
  return { publicKey, privateKey, address: sha256(publicKey).slice(0, 40) };
}

export function signMessage(message: string, privatePem: string): string {
  const privateKey = createPrivateKey(privatePem);
  return cryptoSign(null, Buffer.from(message), privateKey).toString("base64");
}

export function verifyMessage(message: string, signature: string, publicKeyBase64: string): boolean {
  try {
    const publicKey = createPublicKey({
      key: Buffer.from(publicKeyBase64, "base64"),
      format: "der",
      type: "spki"
    });
    return cryptoVerify(null, Buffer.from(message), publicKey, Buffer.from(signature, "base64"));
  } catch {
    return false;
  }
}
