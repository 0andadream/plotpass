/* PlotPass scoring reference model. Must match circuit/build.mjs and the BLIF. */
(function (global) {
  const CLASS_LABEL = ["Low", "Moderate", "High", "Severe"];

  function referenceScore({ slope, rain, soil, water, disturbed }) {
    const s = slope & 3, r = rain & 3, t = soil & 3, w = water & 3, d = disturbed ? 1 : 0;
    const score = 2 * s + r + t + w + 2 * d;
    let klass;
    if (score <= 4) klass = 0;
    else if (score <= 8) klass = 1;
    else if (score <= 12) klass = 2;
    else klass = 3;
    return { score, klass, label: CLASS_LABEL[klass] };
  }

  function packInputs({ slope, rain, soil, water, disturbed }) {
    return (slope & 3) | ((rain & 3) << 2) | ((soil & 3) << 4) | ((water & 3) << 6) | ((disturbed ? 1 : 0) << 8);
  }

  function unpackInputs(bits) {
    return {
      slope: bits & 3,
      rain: (bits >> 2) & 3,
      soil: (bits >> 4) & 3,
      water: (bits >> 6) & 3,
      disturbed: (bits >> 8) & 1
    };
  }

  function packBitsToBytes(value, nBits) {
    const n = Math.ceil(nBits / 8);
    const out = new Uint8Array(n);
    for (let i = 0; i < nBits; i++) {
      if ((value >> i) & 1) out[i >> 3] |= 1 << (i & 7);
    }
    return out;
  }

  function unpackBitsFromBytes(bytes, nBits) {
    let v = 0;
    const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    for (let i = 0; i < nBits; i++) {
      const b = arr[i >> 3] ?? 0;
      if ((b >> (i & 7)) & 1) v |= 1 << i;
    }
    return v;
  }

  function unpackOutputs(bits) {
    const score = bits & 31;
    const klass = (bits >> 5) & 3;
    return { score, klass, label: CLASS_LABEL[klass] };
  }

  function hexBytes(u8) {
    return "0x" + Array.from(u8).map((b) => b.toString(16).padStart(2, "0")).join("");
  }

  global.PlotPass = global.PlotPass || {};
  global.PlotPass.circuit = {
    CLASS_LABEL,
    N_IN: 9,
    N_OUT: 7,
    referenceScore,
    packInputs,
    unpackInputs,
    packBitsToBytes,
    unpackBitsFromBytes,
    unpackOutputs,
    hexBytes
  };
})(window);
