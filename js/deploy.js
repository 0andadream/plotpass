/* PlotPass X Layer tape-out and deploy page.
   Uses an injected wallet only (window.okxwallet or window.ethereum).
   Never asks for or handles a private key. */
(function (global) {
  "use strict";

  const CHAIN_ID = 196;
  const CHAIN_ID_HEX = "0xc4";
  const RPCS = ["https://rpc.xlayer.tech", "https://xlayerrpc.okx.com"];
  const EXPLORER = "https://www.oklink.com/xlayer";
  const FACTORY = "0x1f09DAeFA827f02CBb40967cc91b259763760761";
  const BEM = "0x60e62Efa9405d6873C5deaBD4E6CC91c25363952";
  const RESERVE_WEI = 5n * 10n ** 15n; /* 0.005 OKB demo lock */
  const STORAGE_KEY = "plotpass-deploy-v1";
  const TAPED_OUT_TOPIC =
    "0xc11215e417669c143c8a07aeb778034c0a0a85ebdf305d64a629b19a7a9ce031";

  const VECTORS = [
    { name: "Palisades", input: "0x9201", expect: "0x49", note: "score 9, class 2 (High)" },
    { name: "Awka western ridge", input: "0x2f00", expect: "0x4b", note: "score 11, class 2 (High). Not 0x6b." }
  ];

  /* mintPrice=0, protocolFee still native 0.00066 OKB, remaining NAND >= 209.
     Newer CPUs with a 1e6 protocolFee pull BEM and are omitted here. */
  const CPUS = [
    { name: "TapeFun", circuits: "0x39e44dba62811e87fde122ca4d6c082568a384d0", transistors: "0x5d7e99c4d1b71f4d24c9d53f41aed8196064a61f" },
    { name: "Tapee", circuits: "0x34fd3c870ded61b264e3e7062163ea4539f79998", transistors: "0xe19f6f9d10e85a1ef2f3aa753f65ef24bce2018a" },
    { name: "TapeReel", circuits: "0x423446eefaa885b804c7bd9b0bdd130ce2ee00b5", transistors: "0x3896076be165d6a7ec2a70ccf6876673fe245007" },
    { name: "LoteGate", circuits: "0xaa13ae45b0b2d52f210ad7ef12997113a0ebaf21", transistors: "0xbdfacbddd158eac441a5c4f721d88c6b242cd39b" },
    { name: "PULSE Financial Indicators", circuits: "0x9e2849c04a513fe64db07521cbe52d078d905c0e", transistors: "0xd0faafc5b9149cae7bd9af64070fee33c46ed619" },
    { name: "Fizzl", circuits: "0x632910a79eee7fa99e99695510aa95ddee6ef771", transistors: "0xb49c1e6e859b9961c3c3bcf7e4471cf0fecaeddb" },
    { name: "Rug Checker", circuits: "0xdd7f8983f80b77ae3a49fa94f0096b9c6baa6398", transistors: "0x2276c82b08b93d9fa00ba309bde80c5f06fe03c4" },
    { name: "ProofDrop Draw", circuits: "0xfdbab05882fad8556e4f64f74e8532e95cce7cac", transistors: "0x3c854dc8022f9d7e45cff795b8ea04c80578ddbf" },
    { name: "ICAT-Flame Chip", circuits: "0x244fa5b479096a8f3493b3dbb9122b7db18d15c8", transistors: "0xafb261d2b3b1e443a6ee127d9c31fba6d15440c5" },
    { name: "shangpeng", circuits: "0x7335a50819d44402e3d5e00239bbb80a13e7308f", transistors: "0xe45d5a9b01582204f597eb0be44d6e0a335ca6db" }
  ];

  const SEL = {
    tapeout: "0x7bd3ac1d",
    eval: "0x934d06ea",
    tapeoutFee: "0xadfb2b69",
    nextId: "0x61b8ce8c",
    transistors: "0x6fbd1719",
    mint: "0x1b2ef1ca",
    nand: "0x3bcce6c9",
    mintPrice: "0x6817c76c",
    minted: "0x4f02c420",
    supplyCap: "0x8f770ad0",
    protocolFee: "0xb0e21e8a",
    cpuName: "0x700ed104",
    balanceOf: "0x00fdd58e",
    bem: "0x8765cf7b",
    deployFee: "0x9d2c5bd6", /* may be unused on the page */
    balanceOfErc20: "0x70a08231"
  };

  const art = global.PlotPassDeployArtifacts || {};
  const state = {
    account: null,
    cpu: CPUS[0],
    fees: null,
    nandBal: 0n,
    okb: 0n,
    bem: 0n,
    gasPrice: 0n,
    estimates: null,
    mintTx: null,
    tapeTx: null,
    circuitId: null,
    verified: false,
    cert: null,
    certTx: null,
    escrow: null,
    escrowTx: null,
    busy: false
  };

  function $(id) { return document.getElementById(id); }
  function provider() {
    if (global.okxwallet) return global.okxwallet;
    if (global.ethereum) return global.ethereum;
    return null;
  }
  function pad32(hex) {
    return hex.replace(/^0x/i, "").toLowerCase().padStart(64, "0");
  }
  function encAddr(a) { return pad32((a || "0x").replace(/^0x/i, "")); }
  function encUint(n) { return pad32(BigInt(n).toString(16)); }
  function encBytesPayload(hex) {
    const h = (hex || "0x").replace(/^0x/i, "").toLowerCase();
    const raw = h.length % 2 ? "0" + h : h;
    const padded = raw + "0".repeat((64 - (raw.length % 64)) % 64);
    return encUint(raw.length / 2) + padded;
  }
  function encString(s) {
    const bytes = new TextEncoder().encode(s || "");
    let raw = "";
    for (let i = 0; i < bytes.length; i++) raw += bytes[i].toString(16).padStart(2, "0");
    const padded = raw + "0".repeat((64 - (raw.length % 64)) % 64);
    return encUint(bytes.length) + padded;
  }
  function isAddr(a) { return /^0x[0-9a-fA-F]{40}$/.test(a || ""); }
  function shortAddr(a) {
    if (!a) return "";
    return a.slice(0, 6) + "…" + a.slice(-4);
  }
  function fmtOkb(wei, digits) {
    const v = BigInt(wei || 0);
    const neg = v < 0n;
    const n = neg ? -v : v;
    const whole = n / 10n ** 18n;
    const frac = (n % 10n ** 18n).toString().padStart(18, "0");
    const d = digits == null ? 6 : digits;
    let s = whole.toString() + "." + frac.slice(0, d);
    s = s.replace(/\.?0+$/, "") || "0";
    return (neg ? "−" : "") + s;
  }
  function hexToBig(h) {
    if (!h || h === "0x") return 0n;
    return BigInt(h);
  }
  function decodeString(res) {
    if (!res || res === "0x" || res.length < 130) return "";
    const h = res.slice(2);
    try {
      const off = parseInt(h.slice(0, 64), 16) * 2;
      const n = parseInt(h.slice(off, off + 64), 16);
      const raw = h.slice(off + 64, off + 64 + n * 2);
      const bytes = new Uint8Array(n);
      for (let i = 0; i < n; i++) bytes[i] = parseInt(raw.substr(i * 2, 2), 16);
      return new TextDecoder().decode(bytes);
    } catch (e) {
      return "";
    }
  }
  function decodeRevert(data, message) {
    if (message && /reverted/i.test(message) && !data) return message;
    const hex = (data || "").toString();
    if (hex.startsWith("0x08c379a0") && hex.length >= 138) {
      const s = decodeString("0x" + hex.slice(10));
      if (s) return s;
    }
    if (hex.startsWith("0x03dee4c5")) return "insufficient NAND (ERC-1155)";
    if (hex.startsWith("0xfb8f41b2")) return "ERC-20 allowance missing (this processor likely wants BEM, not OKB)";
    return message || "transaction reverted";
  }
  function oklinkTx(h) { return EXPLORER + "/tx/" + h; }
  function oklinkAddr(a) { return EXPLORER + "/address/" + a; }

  async function rpcPublic(method, params) {
    let last;
    const body = JSON.stringify({ jsonrpc: "2.0", id: 1, method: method, params: params });
    for (let i = 0; i < RPCS.length; i++) {
      try {
        const res = await fetch(RPCS[i], {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: body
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

  async function rpc(method, params) {
    const p = provider();
    if (p && p.request && state.account) {
      try {
        return await p.request({ method: method, params: params });
      } catch (e) {
        /* fall through to public RPC for reads */
        if (method === "eth_sendTransaction" || method === "eth_requestAccounts" ||
            method === "wallet_switchEthereumChain" || method === "wallet_addEthereumChain" ||
            method === "eth_accounts") {
          throw e;
        }
      }
    }
    return rpcPublic(method, params);
  }

  async function ethCall(to, data, from, value) {
    const tx = { to: to, data: data };
    if (from) tx.from = from;
    if (value != null) tx.value = "0x" + BigInt(value).toString(16);
    return rpc("eth_call", [tx, "latest"]);
  }
  async function estimateGas(tx) {
    return hexToBig(await rpc("eth_estimateGas", [tx]));
  }

  function mintData(amount) {
    return SEL.mint + encUint(0) + encUint(amount);
  }
  function tapeoutData() {
    /* tapeout(bytes nl, uint32 nIn, uint32 nOut) */
    const head = encUint(0x60) + encUint(art.nIn) + encUint(art.nOut);
    return SEL.tapeout + head + encBytesPayload(art.netlistHex);
  }
  function evalData(circuitId, inputHex) {
    return SEL.eval + encUint(circuitId) + encUint(64) + encBytesPayload(inputHex);
  }
  function decodeEval(res) {
    const h = (res || "0x").replace(/^0x/, "");
    if (h.length < 128) throw new Error("short eval return");
    const offset = parseInt(h.slice(0, 64), 16) * 2;
    const len = parseInt(h.slice(offset, offset + 64), 16);
    const body = h.slice(offset + 64, offset + 64 + len * 2);
    return "0x" + body;
  }
  function ctorCert(evalTarget, circuitId, version) {
    const head = encAddr(evalTarget) + encUint(circuitId) + encUint(96);
    return art.certificateBytecode + head + encString(version);
  }
  function ctorEscrow(evalTarget, circuitId, cert) {
    return art.escrowBytecode + encAddr(evalTarget) + encUint(circuitId) + encAddr(cert);
  }

  function setText(id, text) {
    const el = $(id);
    if (el) el.textContent = text;
  }
  function setHtml(id, html) {
    const el = $(id);
    if (el) el.innerHTML = html;
  }
  function setStatus(id, text, kind) {
    const el = $(id);
    if (!el) return;
    el.textContent = text || "";
    el.className = "deploy-status" + (kind ? " is-" + kind : "");
  }
  function rowLine(label, value, copy, href) {
    const v = value || "—";
    let btns = "";
    if (copy && value) btns += " <button type=\"button\" class=\"btn-sm deploy-copy\" data-copy=\"" + escapeAttr(value) + "\">Copy</button>";
    if (href && value) btns += " <a class=\"deploy-link\" href=\"" + href + "\" target=\"_blank\" rel=\"noopener\">OKLink</a>";
    return "<div class=\"deploy-kv\"><span>" + label + "</span><code>" + escapeHtml(v) + "</code>" + btns + "</div>";
  }
  function escapeHtml(s) {
    return String(s).replace(/[&<>\"']/g, function (c) {
      return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" })[c];
    });
  }
  function escapeAttr(s) {
    return escapeHtml(s);
  }

  function bindCopy(root) {
    (root || document).querySelectorAll("[data-copy]").forEach(function (btn) {
      if (btn._bound) return;
      btn._bound = true;
      btn.addEventListener("click", function () {
        const t = btn.getAttribute("data-copy") || "";
        const done = function () {
          const prev = btn.textContent;
          btn.textContent = "Copied";
          setTimeout(function () { btn.textContent = prev; }, 1200);
        };
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(t).then(done).catch(function () { fallbackCopy(t); done(); });
        } else {
          fallbackCopy(t);
          done();
        }
      });
    });
  }
  function fallbackCopy(t) {
    const ta = document.createElement("textarea");
    ta.value = t;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.left = "-9999px";
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand("copy"); } catch (e) {}
    document.body.removeChild(ta);
  }

  function persist() {
    try {
      const snap = {
        account: state.account,
        cpu: state.cpu,
        mintTx: state.mintTx,
        tapeTx: state.tapeTx,
        circuitId: state.circuitId == null ? null : String(state.circuitId),
        verified: !!state.verified,
        cert: state.cert,
        certTx: state.certTx,
        escrow: state.escrow,
        escrowTx: state.escrowTx
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(snap));
    } catch (e) {}
  }
  function restore() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const s = JSON.parse(raw);
      if (s.cpu && s.cpu.circuits) state.cpu = s.cpu;
      if (s.mintTx) state.mintTx = s.mintTx;
      if (s.tapeTx) state.tapeTx = s.tapeTx;
      if (s.circuitId != null) state.circuitId = s.circuitId;
      if (s.verified) state.verified = true;
      if (s.cert) state.cert = s.cert;
      if (s.certTx) state.certTx = s.certTx;
      if (s.escrow) state.escrow = s.escrow;
      if (s.escrowTx) state.escrowTx = s.escrowTx;
    } catch (e) {}
  }

  function currentCpu() {
    const sel = $("deploy-cpu");
    const v = sel ? sel.value : "0";
    if (v === "custom") {
      const c = ($("deploy-custom-circuits") || {}).value || "";
      const t = ($("deploy-custom-trans") || {}).value || "";
      return { name: "Custom", circuits: c.trim(), transistors: t.trim() };
    }
    const i = parseInt(v, 10);
    return CPUS[i] || CPUS[0];
  }

  async function ensureChain() {
    const p = provider();
    const id = await p.request({ method: "eth_chainId" });
    if (parseInt(id, 16) === CHAIN_ID) return;
    try {
      await p.request({ method: "wallet_switchEthereumChain", params: [{ chainId: CHAIN_ID_HEX }] });
    } catch (err) {
      if (err && (err.code === 4902 || err.code === -32603)) {
        await p.request({
          method: "wallet_addEthereumChain",
          params: [{
            chainId: CHAIN_ID_HEX,
            chainName: "X Layer",
            nativeCurrency: { name: "OKB", symbol: "OKB", decimals: 18 },
            rpcUrls: RPCS,
            blockExplorerUrls: [EXPLORER]
          }]
        });
      } else {
        throw err;
      }
    }
  }

  async function connect() {
    const p = provider();
    if (!p) {
      setStatus("deploy-wallet-status", "No injected wallet found. Open this page in the OKX wallet dapp browser.", "err");
      return;
    }
    try {
      const accounts = await p.request({ method: "eth_requestAccounts" });
      state.account = accounts && accounts[0] ? accounts[0].toLowerCase() : null;
      await ensureChain();
      setText("deploy-wallet-addr", state.account);
      setStatus("deploy-wallet-status", "Connected on X Layer (chain 196). Fees below are read live before you approve anything.", "ok");
      persist();
      await refresh();
    } catch (err) {
      setStatus("deploy-wallet-status", "Wallet request failed: " + ((err && err.message) || err), "err");
    }
  }

  async function loadCpuMeta(cpu) {
    if (!isAddr(cpu.circuits)) throw new Error("Enter a valid circuits address.");
    let trans = cpu.transistors;
    if (!isAddr(trans)) {
      trans = "0x" + (await ethCall(cpu.circuits, SEL.transistors)).slice(-40);
    }
    const feeHex = await ethCall(cpu.circuits, SEL.tapeoutFee);
    const nextHex = await ethCall(cpu.circuits, SEL.nextId);
    const price = hexToBig(await ethCall(trans, SEL.mintPrice));
    const minted = hexToBig(await ethCall(trans, SEL.minted));
    const cap = hexToBig(await ethCall(trans, SEL.supplyCap));
    const proto = hexToBig(await ethCall(trans, SEL.protocolFee));
    let name = cpu.name || "";
    try { name = decodeString(await ethCall(trans, SEL.cpuName)) || name; } catch (e) {}
    let nandId = 0n;
    try { nandId = hexToBig(await ethCall(trans, SEL.nand)); } catch (e) {}
    return {
      name: name,
      circuits: cpu.circuits,
      transistors: trans,
      tapeoutFee: hexToBig(feeHex),
      nextId: hexToBig(nextHex),
      mintPrice: price,
      minted: minted,
      cap: cap,
      remain: cap - minted,
      protocolFee: proto,
      nandId: nandId
    };
  }

  async function nandBalance(trans, account, nandId) {
    const data = SEL.balanceOf + encAddr(account) + encUint(nandId || 0);
    return hexToBig(await ethCall(trans, data));
  }

  async function refresh() {
    const cpu = currentCpu();
    state.cpu = cpu;
    try {
      const gasPrice = hexToBig(await rpcPublic("eth_gasPrice", []));
      state.gasPrice = gasPrice || 20000001n;
    } catch (e) {
      state.gasPrice = 20000001n;
    }
    let fees;
    try {
      fees = await loadCpuMeta(cpu);
      state.fees = fees;
    } catch (e) {
      setStatus("deploy-cpu-status", "Could not read this processor: " + ((e && e.message) || e), "err");
      return;
    }
    const remainOk = fees.remain >= BigInt(art.gates);
    const priceOk = fees.mintPrice === 0n;
    const feeLooksNative = fees.protocolFee >= 10n ** 12n; /* old 0.00066 OKB vs 1e6 BEM units */
    let warn = "";
    if (!priceOk) warn += "Mint price is not zero. ";
    if (!remainOk) warn += "Not enough NAND left in the cap (" + fees.remain.toString() + " remaining, need " + art.gates + "). ";
    if (!feeLooksNative) warn += "Protocol fee looks like the newer BEM path; minting may fail without a BEM approval. Pick a listed processor instead. ";
    const meta =
      fees.name + " · mint price " + fmtOkb(fees.mintPrice * BigInt(art.gates)) +
      " OKB for " + art.gates + " NAND · protocol fee " + fmtOkb(fees.protocolFee, 8) +
      " OKB · remaining " + fees.remain.toString() + " / " + fees.cap.toString() +
      " · TAPEOUT_FEE() " + fmtOkb(fees.tapeoutFee, 8) + " OKB exactly · nextId " + fees.nextId.toString();
    setStatus("deploy-cpu-status", meta + (warn ? " — " + warn : ""), warn ? "warn" : "ok");

    if (state.account) {
      try {
        state.okb = hexToBig(await rpcPublic("eth_getBalance", [state.account, "latest"]));
        state.nandBal = await nandBalance(fees.transistors, state.account, fees.nandId);
        try {
          const bemData = SEL.balanceOfErc20 + encAddr(state.account);
          state.bem = hexToBig(await rpcPublic("eth_call", [{ to: BEM, data: bemData }, "latest"]));
        } catch (e) { state.bem = 0n; }
      } catch (e) {
        setStatus("deploy-bal-status", "Balance read failed: " + ((e && e.message) || e), "err");
      }
    }
    setText("deploy-okb", state.account ? fmtOkb(state.okb, 6) + " OKB" : "—");
    setText("deploy-bem", state.account ? fmtOkb(state.bem, 4) + " BEM" : "—");
    setText("deploy-nand", state.account ? state.nandBal.toString() + " NAND" : "—");
    setText("deploy-gasprice", fmtOkb(state.gasPrice, 12) + " OKB (" + (Number(state.gasPrice) / 1e9).toFixed(3) + " gwei)");

    await estimateAll(fees);
    renderBudget();
    renderResults();
    updateButtons();
  }

  async function estimateAll(fees) {
    const need = BigInt(art.gates);
    const from = state.account || "0x3750e5aa1f9361234f01a97d0d3b23561191b3fd";
    const est = {
      mintGas: 90106n,
      tapeGas: 830000n,
      certGas: 2057589n,
      escrowGas: 1171860n,
      mintValue: fees.mintPrice * need + fees.protocolFee,
      tapeValue: fees.tapeoutFee,
      notes: []
    };
    /* mint estimate (works without NAND) */
    try {
      est.mintGas = await estimateGas({
        from: from,
        to: fees.transistors,
        data: mintData(need),
        value: "0x" + est.mintValue.toString(16)
      });
    } catch (e) {
      est.notes.push("Mint estimate used the measured 90,106 gas fallback (" + decodeRevert((e && e.data) || "", (e && e.message) || e) + ").");
    }
    /* tapeout estimate only if this wallet already holds NAND, or use fork-measured 810,602 */
    if (state.nandBal >= need && state.account) {
      try {
        est.tapeGas = await estimateGas({
          from: state.account,
          to: fees.circuits,
          data: tapeoutData(),
          value: "0x" + fees.tapeoutFee.toString(16)
        });
      } catch (e) {
        est.notes.push("Tape-out estimate used the fork-measured 830,000 gas fallback.");
      }
    } else {
      est.notes.push("Tape-out gas is the 830,000-unit figure measured on a mainnet fork (actual 810,602). Live estimateGas runs after you mint NAND.");
    }
    /* contract creates */
    try {
      const dummyId = fees.nextId + 1n;
      est.certGas = await estimateGas({
        from: from,
        data: ctorCert(fees.circuits, dummyId, art.circuitVersion)
      });
    } catch (e) {
      est.notes.push("Certificate gas used the mainnet estimate fallback 2,057,589.");
    }
    try {
      est.escrowGas = await estimateGas({
        from: from,
        data: ctorEscrow(fees.circuits, 1, "0x1111111111111111111111111111111111111111")
      });
    } catch (e) {
      est.notes.push("Escrow gas used the mainnet estimate fallback 1,171,860.");
    }
    state.estimates = est;
  }

  function renderBudget() {
    const el = $("deploy-budget");
    if (!el || !state.fees || !state.estimates) return;
    const e = state.estimates;
    const gp = state.gasPrice || 20000001n;
    const mintGasWei = e.mintGas * gp;
    const tapeGasWei = e.tapeGas * gp;
    const certGasWei = e.certGas * gp;
    const escGasWei = e.escrowGas * gp;
    const gasTotal = mintGasWei + tapeGasWei + certGasWei + escGasWei;
    const feesTotal = e.mintValue + e.tapeValue;
    const onchain = feesTotal + gasTotal;
    const withReserve = onchain + RESERVE_WEI;
    const skipMint = state.nandBal >= BigInt(art.gates);
    const payable = skipMint ? (e.tapeValue + tapeGasWei + certGasWei + escGasWei) : onchain;
    const payableWithReserve = payable + RESERVE_WEI;
    const bal = state.okb;
    const room = state.account ? bal - payableWithReserve : 0n;
    const ok = !state.account || room >= 0n;
    const rows = [
      ["Mint " + art.gates + " NAND (protocol fee" + (e.mintValue === state.fees.protocolFee ? "" : " + mint price") + ")", fmtOkb(skipMint ? 0 : e.mintValue, 8) + " OKB" + (skipMint ? " (already held)" : "")],
      ["Mint gas (~" + e.mintGas.toString() + " units)", fmtOkb(skipMint ? 0 : mintGasWei, 8) + " OKB"],
      ["TAPEOUT_FEE() — must be exact", fmtOkb(e.tapeValue, 8) + " OKB"],
      ["Tape-out gas (~" + e.tapeGas.toString() + " units)", fmtOkb(tapeGasWei, 8) + " OKB"],
      ["PlotPassCertificate create (~" + e.certGas.toString() + " units)", fmtOkb(certGasWei, 8) + " OKB"],
      ["PlotPassEscrow create (~" + e.escrowGas.toString() + " units)", fmtOkb(escGasWei, 8) + " OKB"],
      ["Reserved for a 0.005 OKB demo lock", fmtOkb(RESERVE_WEI, 8) + " OKB"],
      ["Total with reserve", fmtOkb(payableWithReserve, 8) + " OKB"]
    ];
    if (state.account) {
      rows.push(["Wallet OKB", fmtOkb(bal, 8) + " OKB"]);
      rows.push(["Left after (incl. reserve)", fmtOkb(room, 8) + " OKB"]);
    }
    let html = "<table><thead><tr><th>Item</th><th>OKB</th></tr></thead><tbody>";
    for (let i = 0; i < rows.length; i++) {
      const last = i >= rows.length - (state.account ? 3 : 1);
      html += "<tr" + (last ? " class=\"deploy-total\"" : "") + "><td>" + escapeHtml(rows[i][0]) + "</td><td class=\"mono\">" + escapeHtml(rows[i][1]) + "</td></tr>";
    }
    html += "</tbody></table>";
    if (e.notes.length) {
      html += "<p class=\"deploy-note\">" + e.notes.map(escapeHtml).join(" ") + "</p>";
    }
    html += "<p class=\"deploy-note\">X Layer gas is priced at " + (Number(gp) / 1e9).toFixed(3) + " gwei right now, so fees (0.00066 mint + 0.0013 tape-out) dominate. Creating your own CPU is a separate path: the factory now charges 0.1 BEM, and this wallet holds " + fmtOkb(state.bem, 4) + " BEM.</p>";
    el.innerHTML = html;
    const budgetOk = $("deploy-budget-flag");
    if (budgetOk) {
      if (!state.account) {
        budgetOk.textContent = "Connect to compare this estimate to your live balance.";
        budgetOk.className = "deploy-status";
      } else if (ok) {
        budgetOk.textContent = "Fits the wallet, with 0.005 OKB kept back for a later demo lock.";
        budgetOk.className = "deploy-status is-ok";
      } else {
        budgetOk.textContent = "This does not fit. Top up OKB before approving, or skip a step you have already done.";
        budgetOk.className = "deploy-status is-err";
      }
    }
    state.budgetOk = ok;
    state.payable = payable;
  }

  function renderResults() {
    const el = $("deploy-results");
    if (!el) return;
    const parts = [];
    if (state.cpu && state.cpu.circuits) {
      parts.push(rowLine("Processor / circuits", state.cpu.circuits, true, oklinkAddr(state.cpu.circuits)));
    }
    if (state.cpu && state.cpu.transistors) {
      parts.push(rowLine("Transistors", state.cpu.transistors, true, oklinkAddr(state.cpu.transistors)));
    }
    if (state.mintTx) parts.push(rowLine("Mint tx", state.mintTx, true, oklinkTx(state.mintTx)));
    if (state.tapeTx) parts.push(rowLine("Tape-out tx", state.tapeTx, true, oklinkTx(state.tapeTx)));
    if (state.circuitId != null) parts.push(rowLine("circuitId", String(state.circuitId), true, null));
    if (state.verified) parts.push(rowLine("eval() Palisades / Awka", "0x49 / 0x4b — matched", false, null));
    if (state.cert) parts.push(rowLine("PlotPassCertificate", state.cert, true, oklinkAddr(state.cert)));
    if (state.certTx) parts.push(rowLine("Certificate tx", state.certTx, true, oklinkTx(state.certTx)));
    if (state.escrow) parts.push(rowLine("PlotPassEscrow", state.escrow, true, oklinkAddr(state.escrow)));
    if (state.escrowTx) parts.push(rowLine("Escrow tx", state.escrowTx, true, oklinkTx(state.escrowTx)));
    if (!parts.length) {
      el.innerHTML = "<p class=\"deploy-note\">Addresses and transaction hashes will land here after you sign. They stay on this phone if you refresh.</p>";
      return;
    }
    el.innerHTML = parts.join("");
    bindCopy(el);
  }

  function updateButtons() {
    const hasWallet = !!provider();
    const connected = !!state.account;
    const fees = state.fees;
    const need = BigInt(art.gates || 209);
    const minted = connected && state.nandBal >= need;
    const taped = state.circuitId != null;
    const verified = !!state.verified;
    const hasCert = !!state.cert;
    $("btn-deploy-connect").disabled = !hasWallet || state.busy;
    $("btn-deploy-mint").disabled = !connected || !fees || state.busy || minted;
    $("btn-deploy-tape").disabled = !connected || !fees || state.busy || !minted || taped;
    $("btn-deploy-verify").disabled = !connected || !fees || state.busy || !taped;
    $("btn-deploy-cert").disabled = !connected || !fees || state.busy || !verified || hasCert;
    $("btn-deploy-escrow").disabled = !connected || !fees || state.busy || !verified || !hasCert || !!state.escrow;
    if ($("btn-deploy-mint")) $("btn-deploy-mint").textContent = minted ? "NAND already held" : "Mint 209 NAND";
    if ($("btn-deploy-tape")) $("btn-deploy-tape").textContent = taped ? "Already taped out" : "Tape out plotpass-score";
    if ($("btn-deploy-cert")) $("btn-deploy-cert").textContent = hasCert ? "Certificate deployed" : "Deploy PlotPassCertificate";
    if ($("btn-deploy-escrow")) $("btn-deploy-escrow").textContent = state.escrow ? "Escrow deployed" : "Deploy PlotPassEscrow";
  }

  async function waitReceipt(hash) {
    for (let i = 0; i < 80; i++) {
      const rec = await rpc("eth_getTransactionReceipt", [hash]);
      if (rec && rec.blockNumber) return rec;
      await new Promise(function (r) { setTimeout(r, 1500); });
    }
    throw new Error("Timed out waiting for " + hash);
  }

  function parseCircuitId(rec, circuits) {
    const logs = rec.logs || [];
    const want = (circuits || "").toLowerCase();
    for (let i = 0; i < logs.length; i++) {
      const lg = logs[i];
      const topics = lg.topics || [];
      if (topics[0] === TAPED_OUT_TOPIC && (!want || (lg.address || "").toLowerCase() === want)) {
        return BigInt(topics[1]);
      }
    }
    for (let i = 0; i < logs.length; i++) {
      const topics = logs[i].topics || [];
      if (topics[0] === TAPED_OUT_TOPIC) return BigInt(topics[1]);
    }
    return null;
  }

  async function sendTx(tx, statusId, label) {
    const p = provider();
    if (!p) throw new Error("No wallet.");
    setStatus(statusId, "Confirm " + label + " in your wallet…", "");
    const hash = await p.request({ method: "eth_sendTransaction", params: [tx] });
    setStatus(statusId, "Submitted " + shortAddr(hash) + " — waiting for a receipt…", "");
    const rec = await waitReceipt(hash);
    if (rec.status === "0x0") {
      throw new Error(label + " reverted (" + hash + ").");
    }
    return { hash: hash, rec: rec };
  }

  async function doMint() {
    if (state.busy) return;
    const fees = state.fees;
    const need = BigInt(art.gates);
    if (state.nandBal >= need) {
      setStatus("deploy-mint-status", "You already hold " + state.nandBal.toString() + " NAND. Skipping mint.", "ok");
      updateButtons();
      return;
    }
    const value = fees.mintPrice * need + fees.protocolFee;
    setStatus("deploy-mint-status",
      "You are about to mint " + need.toString() + " NAND on " + (fees.name || "this processor") +
      " (you do not own this CPU). Value: " + fmtOkb(value, 8) + " OKB protocol fee" +
      (fees.mintPrice ? " plus mint price." : ".") + " Confirm in the wallet.",
      "warn");
    state.busy = true;
    updateButtons();
    try {
      let gas = state.estimates && state.estimates.mintGas;
      try {
        gas = await estimateGas({
          from: state.account,
          to: fees.transistors,
          data: mintData(need),
          value: "0x" + value.toString(16)
        });
      } catch (e) {
        const msg = decodeRevert((e && e.data) || "", (e && e.message) || e);
        throw new Error("Mint would revert: " + msg);
      }
      const sent = await sendTx({
        from: state.account,
        to: fees.transistors,
        data: mintData(need),
        value: "0x" + value.toString(16),
        gas: "0x" + (gas * 12n / 10n).toString(16)
      }, "deploy-mint-status", "the NAND mint");
      state.mintTx = sent.hash;
      state.nandBal = await nandBalance(fees.transistors, state.account, fees.nandId);
      setStatus("deploy-mint-status",
        "Minted. You hold " + state.nandBal.toString() + " NAND. Tx " + sent.hash,
        "ok");
      persist();
      await refresh();
    } catch (e) {
      setStatus("deploy-mint-status", "Mint failed: " + ((e && e.message) || e), "err");
    } finally {
      state.busy = false;
      updateButtons();
      renderResults();
    }
  }

  async function doTape() {
    if (state.busy) return;
    const fees = state.fees;
    if (state.nandBal < BigInt(art.gates)) {
      setStatus("deploy-tape-status", "Mint " + art.gates + " NAND first. Tape-out burns one NAND per gate.", "err");
      return;
    }
    const fee = fees.tapeoutFee;
    setStatus("deploy-tape-status",
      "You will send exactly " + fmtOkb(fee, 8) + " OKB as TAPEOUT_FEE(). Under or over reverts. " +
      art.gates + " NAND will be burned. Netlist is " + ((art.netlistHex.length - 2) / 2) +
      " bytes, " + art.nIn + " inputs, " + art.nOut + " outputs. Confirm in the wallet.",
      "warn");
    state.busy = true;
    updateButtons();
    try {
      let gas;
      try {
        gas = await estimateGas({
          from: state.account,
          to: fees.circuits,
          data: tapeoutData(),
          value: "0x" + fee.toString(16)
        });
      } catch (e) {
        throw new Error("Tape-out would revert: " + decodeRevert((e && e.data) || "", (e && e.message) || e));
      }
      const sent = await sendTx({
        from: state.account,
        to: fees.circuits,
        data: tapeoutData(),
        value: "0x" + fee.toString(16),
        gas: "0x" + (gas * 12n / 10n).toString(16)
      }, "deploy-tape-status", "tapeout()");
      state.tapeTx = sent.hash;
      let cid = parseCircuitId(sent.rec, fees.circuits);
      if (cid == null) {
        const nxt = hexToBig(await ethCall(fees.circuits, SEL.nextId));
        cid = nxt;
      }
      state.circuitId = cid;
      state.verified = false;
      setStatus("deploy-tape-status",
        "Taped out. circuitId " + cid.toString() + ". Tx " + sent.hash + ". Next: verify eval() before deploying contracts.",
        "ok");
      persist();
      renderResults();
      /* auto-run verify */
      await doVerify();
    } catch (e) {
      setStatus("deploy-tape-status", "Tape-out failed: " + ((e && e.message) || e), "err");
    } finally {
      state.busy = false;
      updateButtons();
    }
  }

  async function doVerify() {
    const fees = state.fees;
    const cid = state.circuitId;
    if (cid == null) {
      setStatus("deploy-verify-status", "No circuitId yet.", "err");
      return;
    }
    const lines = [];
    let ok = true;
    try {
      for (let i = 0; i < VECTORS.length; i++) {
        const v = VECTORS[i];
        const raw = await ethCall(fees.circuits, evalData(cid, v.input));
        const out = decodeEval(raw).toLowerCase();
        const expect = v.expect.toLowerCase();
        const gotByte = "0x" + out.replace(/^0x/, "").slice(-2);
        const match = gotByte === expect;
        if (!match) ok = false;
        lines.push(v.name + " " + v.input + " → " + gotByte + " (expected " + expect + ", " + v.note + ") " + (match ? "OK" : "MISMATCH"));
      }
      if (ok) {
        state.verified = true;
        setStatus("deploy-verify-status", lines.join(" ") + " Deploy is unlocked.", "ok");
      } else {
        state.verified = false;
        setStatus("deploy-verify-status",
          lines.join(" ") + " Stop. Do not deploy the certificate or escrow against this circuitId.",
          "err");
      }
      persist();
      renderResults();
      updateButtons();
    } catch (e) {
      state.verified = false;
      setStatus("deploy-verify-status", "eval() failed: " + ((e && e.message) || e), "err");
      updateButtons();
    }
  }

  async function doCert() {
    if (state.busy) return;
    if (!state.verified) {
      setStatus("deploy-cert-status", "Verify eval() first. Deploy is blocked until Palisades and Awka match.", "err");
      return;
    }
    const fees = state.fees;
    const cid = state.circuitId;
    const data = ctorCert(fees.circuits, cid, art.circuitVersion);
    setStatus("deploy-cert-status",
      "Deploying PlotPassCertificate(" + shortAddr(fees.circuits) + ", " + cid.toString() + ", \"" + art.circuitVersion + "\"). Confirm in the wallet.",
      "warn");
    state.busy = true;
    updateButtons();
    try {
      let gas;
      try { gas = await estimateGas({ from: state.account, data: data }); }
      catch (e) { throw new Error("Certificate estimate failed: " + decodeRevert((e && e.data) || "", (e && e.message) || e)); }
      const sent = await sendTx({
        from: state.account,
        data: data,
        gas: "0x" + (gas * 12n / 10n).toString(16)
      }, "deploy-cert-status", "PlotPassCertificate");
      const addr = sent.rec.contractAddress;
      if (!addr) throw new Error("No contractAddress in the receipt.");
      state.cert = addr;
      state.certTx = sent.hash;
      setStatus("deploy-cert-status", "Deployed " + addr + ". Tx " + sent.hash, "ok");
      persist();
      renderResults();
    } catch (e) {
      setStatus("deploy-cert-status", "Certificate deploy failed: " + ((e && e.message) || e), "err");
    } finally {
      state.busy = false;
      updateButtons();
    }
  }

  async function doEscrow() {
    if (state.busy) return;
    if (!state.verified || !state.cert) {
      setStatus("deploy-escrow-status", "Deploy the certificate first.", "err");
      return;
    }
    const fees = state.fees;
    const cid = state.circuitId;
    const data = ctorEscrow(fees.circuits, cid, state.cert);
    setStatus("deploy-escrow-status",
      "Deploying PlotPassEscrow(" + shortAddr(fees.circuits) + ", " + cid.toString() + ", " + shortAddr(state.cert) + "). Confirm in the wallet.",
      "warn");
    state.busy = true;
    updateButtons();
    try {
      let gas;
      try { gas = await estimateGas({ from: state.account, data: data }); }
      catch (e) { throw new Error("Escrow estimate failed: " + decodeRevert((e && e.data) || "", (e && e.message) || e)); }
      const sent = await sendTx({
        from: state.account,
        data: data,
        gas: "0x" + (gas * 12n / 10n).toString(16)
      }, "deploy-escrow-status", "PlotPassEscrow");
      const addr = sent.rec.contractAddress;
      if (!addr) throw new Error("No contractAddress in the receipt.");
      state.escrow = addr;
      state.escrowTx = sent.hash;
      setStatus("deploy-escrow-status", "Deployed " + addr + ". Tx " + sent.hash + ". Copy the addresses below into js/chain.js and js/escrow.js when you are ready.", "ok");
      persist();
      renderResults();
    } catch (e) {
      setStatus("deploy-escrow-status", "Escrow deploy failed: " + ((e && e.message) || e), "err");
    } finally {
      state.busy = false;
      updateButtons();
    }
  }

  function fillCpuSelect() {
    const sel = $("deploy-cpu");
    if (!sel) return;
    sel.innerHTML = "";
    for (let i = 0; i < CPUS.length; i++) {
      const o = document.createElement("option");
      o.value = String(i);
      o.textContent = CPUS[i].name + " — " + shortAddr(CPUS[i].circuits);
      sel.appendChild(o);
    }
    const custom = document.createElement("option");
    custom.value = "custom";
    custom.textContent = "Use my own circuits / transistors addresses…";
    sel.appendChild(custom);
    /* restore */
    if (state.cpu) {
      const idx = CPUS.findIndex(function (c) { return c.circuits.toLowerCase() === (state.cpu.circuits || "").toLowerCase(); });
      sel.value = idx >= 0 ? String(idx) : "custom";
      if (idx < 0) {
        if ($("deploy-custom-circuits")) $("deploy-custom-circuits").value = state.cpu.circuits || "";
        if ($("deploy-custom-trans")) $("deploy-custom-trans").value = state.cpu.transistors || "";
      }
    }
    toggleCustom();
  }

  function toggleCustom() {
    const box = $("deploy-custom-box");
    const sel = $("deploy-cpu");
    if (box) box.hidden = !(sel && sel.value === "custom");
  }

  function bind() {
    restore();
    fillCpuSelect();
    if ($("btn-deploy-connect")) $("btn-deploy-connect").addEventListener("click", function () { connect(); });
    if ($("btn-deploy-refresh")) $("btn-deploy-refresh").addEventListener("click", function () { refresh(); });
    if ($("btn-deploy-mint")) $("btn-deploy-mint").addEventListener("click", function () { doMint(); });
    if ($("btn-deploy-tape")) $("btn-deploy-tape").addEventListener("click", function () { doTape(); });
    if ($("btn-deploy-verify")) $("btn-deploy-verify").addEventListener("click", function () { doVerify(); });
    if ($("btn-deploy-cert")) $("btn-deploy-cert").addEventListener("click", function () { doCert(); });
    if ($("btn-deploy-escrow")) $("btn-deploy-escrow").addEventListener("click", function () { doEscrow(); });
    if ($("deploy-cpu")) $("deploy-cpu").addEventListener("change", function () {
      toggleCustom();
      refresh();
    });
    ["deploy-custom-circuits", "deploy-custom-trans"].forEach(function (id) {
      if ($(id)) $(id).addEventListener("change", function () { refresh(); });
    });
    const p = provider();
    if (!p) {
      setStatus("deploy-wallet-status", "No injected wallet. Open this URL in the OKX wallet’s dapp browser (or another wallet that injects window.okxwallet / window.ethereum).", "warn");
    } else {
      setStatus("deploy-wallet-status", "Wallet detected. Connect to read your OKB balance and live fees.", "");
      p.request({ method: "eth_accounts" }).then(function (acc) {
        if (acc && acc[0]) connect();
      }).catch(function () {});
      if (p.on) {
        p.on("accountsChanged", function (acc) {
          state.account = acc && acc[0] ? acc[0].toLowerCase() : null;
          if (state.account) connect();
          else {
            setText("deploy-wallet-addr", "");
            updateButtons();
          }
        });
        p.on("chainChanged", function () { if (state.account) connect(); });
      }
    }
    setText("deploy-netlist-meta",
      art.gates + " NAND · " + art.nIn + " in / " + art.nOut + " out · " +
      ((art.netlistHex || "").length - 2) / 2 + " bytes · version " + art.circuitVersion);
    renderResults();
    updateButtons();
    refresh();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", bind);
  else bind();
})(window);
