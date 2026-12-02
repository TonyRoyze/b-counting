/** Software authenticator for protocol tests; no user credentials or browser hooks. */
const bytes = (value: string) => new TextEncoder().encode(value);
const join = (...values: Uint8Array[]) => Uint8Array.from(values.flatMap(value => Array.from(value)));
const b64 = (value: Uint8Array) => btoa(String.fromCharCode(...value)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64 = (value: string) => Uint8Array.from(atob(value.replace(/-/g, "+").replace(/_/g, "/")), char => char.charCodeAt(0));
function cbor(value: number | string | Uint8Array | Map<number | string, unknown>): Uint8Array {
  const head = (major: number, length: number) => length < 24 ? new Uint8Array([major * 32 + length]) : length < 256 ? new Uint8Array([major * 32 + 24, length]) : new Uint8Array([major * 32 + 25, length >> 8, length & 255]);
  if (typeof value === "number") return value < 0 ? head(1, -1 - value) : head(0, value);
  if (typeof value === "string") return join(head(3, bytes(value).length), bytes(value));
  if (value instanceof Uint8Array) return join(head(2, value.length), value);
  return join(head(5, value.size), ...Array.from(value).flatMap(([key, item]) => [cbor(key), cbor(item as Parameters<typeof cbor>[0])]));
}
function der(signature: ArrayBuffer) {
  const data = new Uint8Array(signature);
  const integer = (value: Uint8Array) => {
    let first = 0;
    while (first < value.length - 1 && value[first] === 0) first++;
    const positive = value[first] & 128 ? join(new Uint8Array([0]), value.slice(first)) : value.slice(first);
    return join(new Uint8Array([2, positive.length]), positive);
  };
  const body = join(integer(data.slice(0, 32)), integer(data.slice(32)));
  return join(new Uint8Array([0x30, body.length]), body);
}
export async function softwarePasskey(rpId = "localhost", origin = "http://localhost:5173") {
  const pair = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  const key = await crypto.subtle.exportKey("jwk", pair.publicKey);
  const id = crypto.getRandomValues(new Uint8Array(32));
  const rpHash = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes(rpId)));
  let counter = 0;
  return {
    registration(challenge: string) {
      const cose = cbor(new Map<number, unknown>([[1, 2], [3, -7], [-1, 1], [-2, unb64(key.x!)], [-3, unb64(key.y!)]]));
      const authData = join(rpHash, new Uint8Array([0x45, 0, 0, 0, 0]), new Uint8Array(16), new Uint8Array([0, id.length]), id, cose);
      const attestation = cbor(new Map<string, unknown>([["fmt", "none"], ["attStmt", new Map()], ["authData", authData]]));
      return { id: b64(id), rawId: b64(id), type: "public-key" as const, response: {
        clientDataJSON: b64(bytes(JSON.stringify({ type: "webauthn.create", challenge, origin, crossOrigin: false }))),
        attestationObject: b64(attestation), transports: ["internal"],
      }, clientExtensionResults: {} };
    },
    async assertion(challenge: string) {
      counter++;
      const clientData = bytes(JSON.stringify({ type: "webauthn.get", challenge, origin, crossOrigin: false }));
      const authenticatorData = join(rpHash, new Uint8Array([5, 0, 0, 0, counter]));
      const signature = der(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, pair.privateKey, join(authenticatorData, new Uint8Array(await crypto.subtle.digest("SHA-256", clientData)))));
      return { id: b64(id), rawId: b64(id), type: "public-key" as const, response: { clientDataJSON: b64(clientData), authenticatorData: b64(authenticatorData), signature: b64(signature) }, clientExtensionResults: {} };
    },
  };
}
