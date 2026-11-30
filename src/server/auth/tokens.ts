import { createHash, randomBytes } from "node:crypto";

/** Session tokens: 32 random bytes; the database stores only their SHA-256 (v0.8). */
export const newToken = () => randomBytes(32).toString("base64url");
export const tokenId = (token: string) => createHash("sha256").update(token).digest("hex");
