
import {
  sign
} from "node:crypto";

import {
  getGitHubAppSigningConfig
} from "./github-app.js";

function base64UrlEncode(value) {
  return Buffer
    .from(value)
    .toString("base64url");
}

export function createGitHubAppJWT() {
  const {
    clientId,
    privateKey
  } = getGitHubAppSigningConfig();

  const now = Math.floor(Date.now() / 1000);

  const header = {
    alg: "RS256",
    typ: "JWT"
  };

  const payload = {
    iat: now - 60,
    exp: now + 540,
    iss: clientId
  };

  const encodedHeader = base64UrlEncode(
    JSON.stringify(header)
  );

  const encodedPayload = base64UrlEncode(
    JSON.stringify(payload)
  );

  const unsignedToken =
    `${encodedHeader}.${encodedPayload}`;

  const signature = sign(
    "RSA-SHA256",
    Buffer.from(unsignedToken),
    privateKey
  ).toString("base64url");

  return `${unsignedToken}.${signature}`;
}
