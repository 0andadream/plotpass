/* Keccak-256 (Ethereum, not NIST SHA3) and PlotPass plotId / sourcesHash helpers. */
(function (global) {
  const RC = [
    0x0000000000000001n, 0x0000000000008082n, 0x800000000000808an,
    0x8000000080008000n, 0x000000000000808bn, 0x0000000080000001n,
    0x8000000080008081n, 0x8000000000008009n, 0x000000000000008an,
    0x0000000000000088n, 0x0000000080008009n, 0x000000008000000an,
    0x000000008000808bn, 0x800000000000008bn, 0x8000000000008089n,
    0x8000000000008003n, 0x8000000000008002n, 0x8000000000000080n,
    0x000000000000800an, 0x800000008000000an, 0x8000000080008081n,
    0x8000000000008080n, 0x0000000080000001n, 0x8000000080008008n
  ];
  const RHO = [
    [0, 36, 3, 41, 18],
    [1, 44, 10, 45, 2],
    [62, 6, 43, 15, 61],
    [28, 55, 25, 21, 56],
    [27, 20, 39, 8, 14]
  ];

  function rotl64(x, n) {
    n %= 64;
    if (!n) return x;
    return BigInt.asUintN(64, (x << BigInt(n)) | (x >> BigInt(64 - n)));
  }

  function keccakF(A) {
    for (let round = 0; round < 24; round++) {
      const C = new Array(5);
      for (let x = 0; x < 5; x++) C[x] = A[x][0] ^ A[x][1] ^ A[x][2] ^ A[x][3] ^ A[x][4];
      const D = new Array(5);
      for (let x = 0; x < 5; x++) D[x] = C[(x + 4) % 5] ^ rotl64(C[(x + 1) % 5], 1);
      for (let x = 0; x < 5; x++) for (let y = 0; y < 5; y++) A[x][y] ^= D[x];
      const B = [new Array(5), new Array(5), new Array(5), new Array(5), new Array(5)];
      for (let x = 0; x < 5; x++) {
        for (let y = 0; y < 5; y++) {
          B[y][(2 * x + 3 * y) % 5] = rotl64(A[x][y], RHO[x][y]);
        }
      }
      for (let x = 0; x < 5; x++) {
        for (let y = 0; y < 5; y++) {
          A[x][y] = B[x][y] ^ ((~B[(x + 1) % 5][y]) & B[(x + 2) % 5][y]);
          A[x][y] = BigInt.asUintN(64, A[x][y]);
        }
      }
      A[0][0] ^= RC[round];
    }
  }

  function loadLane(bytes, off) {
    let v = 0n;
    for (let i = 0; i < 8; i++) v |= BigInt(bytes[off + i]) << BigInt(8 * i);
    return v;
  }

  function keccak256Bytes(msg) {
    const A = [0, 1, 2, 3, 4].map(() => [0n, 0n, 0n, 0n, 0n]);
    const rate = 136;
    let offset = 0;
    const block = new Uint8Array(rate);
    const n = msg.length;
    while (offset + rate <= n) {
      for (let x = 0; x < 5; x++) {
        for (let y = 0; y < 5; y++) {
          const i = x + 5 * y;
          if (i < 17) A[x][y] ^= loadLane(msg, offset + i * 8);
        }
      }
      keccakF(A);
      offset += rate;
    }
    const rem = n - offset;
    block.fill(0);
    for (let i = 0; i < rem; i++) block[i] = msg[offset + i];
    block[rem] = 0x01;
    block[rate - 1] ^= 0x80;
    for (let x = 0; x < 5; x++) {
      for (let y = 0; y < 5; y++) {
        const i = x + 5 * y;
        if (i < 17) A[x][y] ^= loadLane(block, i * 8);
      }
    }
    keccakF(A);
    const out = new Uint8Array(32);
    for (let i = 0; i < 4; i++) {
      const x = i % 5, y = Math.floor(i / 5);
      let v = A[x][y];
      for (let b = 0; b < 8; b++) {
        out[i * 8 + b] = Number(v & 0xffn);
        v >>= 8n;
      }
    }
    return out;
  }

  function toHex(bytes) {
    let h = "0x";
    for (let i = 0; i < bytes.length; i++) h += bytes[i].toString(16).padStart(2, "0");
    return h;
  }

  function utf8(s) {
    return new TextEncoder().encode(s);
  }

  function hexToBytes(hex) {
    const h = hex.replace(/^0x/i, "");
    const out = new Uint8Array(h.length / 2);
    for (let i = 0; i < out.length; i++) out[i] = parseInt(h.slice(i * 2, i * 2 + 2), 16);
    return out;
  }

  function keccak256(input) {
    let bytes;
    if (input instanceof Uint8Array) bytes = input;
    else if (typeof input === "string") {
      if (/^0x[0-9a-f]*$/i.test(input) && input.length % 2 === 0) bytes = hexToBytes(input);
      else bytes = utf8(input);
    } else {
      throw new Error("keccak256: expected hex, utf8, or Uint8Array");
    }
    return toHex(keccak256Bytes(bytes));
  }

  function toE6(n) {
    return Math.round(Number(n) * 1e6);
  }

  function encInt32(n) {
    let v = BigInt(n);
    if (v < 0n) v = (1n << 256n) + v;
    return v.toString(16).padStart(64, "0");
  }

  function plotIdFromCoords(lat, lon) {
    const payload = encInt32(toE6(lat)) + encInt32(toE6(lon));
    return keccak256("0x" + payload);
  }

  function plotIdFromParcel(ref) {
    if (!ref) throw new Error("parcel ref required");
    return keccak256(utf8("parcel:" + ref));
  }

  function isoDateLagos(d) {
    return new Date(d || Date.now()).toLocaleDateString("en-CA", { timeZone: "Africa/Lagos" });
  }

  function sourcesDocument(data, collected) {
    const day = collected || isoDateLagos((data && data.when) || Date.now());
    function row(part, fallback) {
      part = part || {};
      return {
        source: part.source || part.cached_from || "",
        collected: part.cached_date || part.collected || fallback
      };
    }
    return JSON.stringify({
      slope: row(data && data.slope, day),
      rain: row(data && data.rain, (data && data.rain && data.rain.year) ? String(data.rain.year) : day),
      soil: row(data && data.soil, day),
      water: row(data && data.water, day)
    });
  }

  function sourcesHash(data, collected) {
    const json = sourcesDocument(data, collected);
    return { json: json, hash: keccak256(utf8(json)) };
  }

  const CIRCUIT_VERSION = "plotpass-score.v1";

  function idsFromCheck(data) {
    const src = sourcesHash(data);
    return {
      latE6: toE6(data.lat),
      lngE6: toE6(data.lon),
      plotId: plotIdFromCoords(data.lat, data.lon),
      sourcesHash: src.hash,
      sourcesJson: src.json,
      circuitVersion: CIRCUIT_VERSION
    };
  }

  global.PlotPass = global.PlotPass || {};
  global.PlotPass.hash = {
    keccak256: keccak256,
    keccak256Bytes: keccak256Bytes,
    toE6: toE6,
    encInt32: encInt32,
    plotIdFromCoords: plotIdFromCoords,
    plotIdFromParcel: plotIdFromParcel,
    sourcesDocument: sourcesDocument,
    sourcesHash: sourcesHash,
    idsFromCheck: idsFromCheck,
    isoDateLagos: isoDateLagos,
    CIRCUIT_VERSION: CIRCUIT_VERSION
  };
})(typeof window !== "undefined" ? window : globalThis);
