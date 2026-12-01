/* Read-only TapeOut eval() on X Layer. No wallet, no spend.
   ABI and addresses from TapeKit / Cerebr TAPEOUT.md / explorer notes.
   Until Matt tapes out plotpass-score.blif, eval() uses the JS reference model. */
(function (global) {
  const XLAYER = {
    chainId: 196,
    name: "X Layer",
    rpcUrls: ["https://rpc.xlayer.tech", "https://xlayerrpc.okx.com"],
    /* Factory; tapeout() and eval() live on a processor (ERC-1155) or its circuits contract. */
    factory: "0x1f09DAeFA827f02CBb40967cc91b259763760761",
    containerOpener: "0x536adD8F30f03b69f6fbF29d425A816A0dC50106",
    /* Filled after tape-out. Processor + circuits + circuitId must all be set. */
    processor: null,
    circuits: null,
    circuitId: null
  };

  const ABI = {
    eval: {
      name: "eval",
      type: "function",
      stateMutability: "view",
      inputs: [
        { name: "circuitId", type: "uint256" },
        { name: "input", type: "bytes" }
      ],
      outputs: [{ name: "", type: "bytes" }]
    },
    circuitInfo: {
      name: "circuitInfo",
      type: "function",
      stateMutability: "view",
      inputs: [{ name: "circuitId", type: "uint256" }],
      outputs: [] /* opaque; selector only for probes */
    },
    tapeout: {
      name: "tapeout",
      type: "function",
      stateMutability: "payable",
      inputs: [
        { name: "netlist", type: "bytes" },
        { name: "nIn", type: "uint32" },
        { name: "nOut", type: "uint32" }
      ],
      outputs: [{ name: "circuitId", type: "uint256" }]
    },
    selectors: {
      eval: "0x934d06ea",
      circuitInfo: "0x084d60f1",
      tapeout: "0x7bd3ac1d"
    }
  };

  function pad32(hexNo0x) {
    return hexNo0x.replace(/^0x/, "").padStart(64, "0");
  }
  function toHex(u8) {
    return "0x" + Array.from(u8).map((b) => b.toString(16).padStart(2, "0")).join("");
  }
  function hexToBytes(hex) {
    const h = hex.replace(/^0x/, "");
    const out = new Uint8Array(h.length / 2);
    for (let i = 0; i < out.length; i++) out[i] = parseInt(h.substr(i * 2, 2), 16);
    return out;
  }

  function encodeEvalCall(circuitId, inputBytes) {
    const id = BigInt(circuitId).toString(16);
    const data = inputBytes instanceof Uint8Array ? inputBytes : hexToBytes(inputBytes);
    const len = data.length.toString(16);
    let body = ABI.selectors.eval + pad32(id) + pad32((64).toString(16)) + pad32(len);
    let pay = "";
    for (let i = 0; i < data.length; i++) pay += data[i].toString(16).padStart(2, "0");
    while (pay.length % 64) pay += "00";
    return body + pay;
  }

  function decodeEvalReturn(hex) {
    const h = hex.replace(/^0x/, "");
    if (h.length < 128) throw new Error("short eval return");
    const offset = parseInt(h.slice(0, 64), 16);
    const start = offset * 2;
    const len = parseInt(h.slice(start, start + 64), 16);
    const body = h.slice(start + 64, start + 64 + len * 2);
    return hexToBytes(body.padEnd(len * 2, "0"));
  }

  async function ethCall(to, data) {
    const body = JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "eth_call",
      params: [{ to, data }, "latest"]
    });
    let last;
    for (const rpc of XLAYER.rpcUrls) {
      try {
        const res = await fetch(rpc, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body
        });
        if (!res.ok) throw new Error("RPC HTTP " + res.status);
        const json = await res.json();
        if (json.error) throw new Error(json.error.message || "RPC error");
        return json.result;
      } catch (e) {
        last = e;
      }
    }
    throw last || new Error("all RPCs failed");
  }

  function configured() {
    return !!(XLAYER.circuits && XLAYER.circuitId != null);
  }

  async function evalOnchain(inputBytes) {
    if (!configured()) {
      return { mode: "mock", reason: "No circuit ID yet. Using the JS reference model." };
    }
    const data = encodeEvalCall(XLAYER.circuitId, inputBytes);
    const raw = await ethCall(XLAYER.circuits, data);
    const bytes = decodeEvalReturn(raw);
    const bits = global.PlotPass.circuit.unpackBitsFromBytes(bytes, 7);
    const out = global.PlotPass.circuit.unpackOutputs(bits);
    return { mode: "onchain", chainId: XLAYER.chainId, circuits: XLAYER.circuits, circuitId: String(XLAYER.circuitId), bytes, ...out };
  }

  async function score(inputs) {
    const ref = global.PlotPass.circuit.referenceScore(inputs);
    const packed = global.PlotPass.circuit.packInputs(inputs);
    const inputBytes = global.PlotPass.circuit.packBitsToBytes(packed, 9);
    try {
      const chain = await evalOnchain(inputBytes);
      if (chain.mode === "onchain") {
        if (chain.score !== ref.score || chain.klass !== ref.klass) {
          return {
            ...ref,
            mode: "mismatch",
            warning: "On-chain eval() disagreed with the JS reference. Showing the reference and the chain result.",
            onchain: chain,
            inputHex: global.PlotPass.circuit.hexBytes(inputBytes)
          };
        }
        return { ...ref, mode: "onchain", onchain: chain, inputHex: global.PlotPass.circuit.hexBytes(inputBytes) };
      }
      return { ...ref, mode: "mock", reason: chain.reason, inputHex: global.PlotPass.circuit.hexBytes(inputBytes) };
    } catch (e) {
      return {
        ...ref,
        mode: "mock",
        reason: "eval() failed (" + ((e && e.message) || e) + "). Using the JS reference model.",
        inputHex: global.PlotPass.circuit.hexBytes(inputBytes)
      };
    }
  }

  global.PlotPass = global.PlotPass || {};
  global.PlotPass.chain = { XLAYER, ABI, encodeEvalCall, decodeEvalReturn, evalOnchain, score, configured };
})(window);
