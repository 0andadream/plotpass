/* PlotPass Risk Escrow UI.
   Injected EIP-1193 wallet, X Layer (196). Addresses are live; lock, claim and mint send real transactions. */
(function (global) {
  const CLASS_LABEL = ["Low", "Moderate", "High", "Severe"];
  const CFG = {
    chainId: 196,
    chainIdHex: "0xc4",
    chainName: "X Layer",
    rpcUrls: ["https://rpc.xlayer.tech", "https://xlayerrpc.okx.com"],
    blockExplorerUrls: ["https://www.oklink.com/xlayer"],
    nativeCurrency: { name: "OKB", symbol: "OKB", decimals: 18 },
    escrow: "0x84E24DefBa3aC927D9671488eaA39508953302EA",
    certificate: "0x9a3B0C0d56E806a7E8422893b75E1c5b72f3a25E",
    defaultAmountOkb: "0.002",
    defaultDays: 7
  };

  const SEL = {
    lock: "0xc6523811",
    claim: "0x379607f5",
    preview: "0xb3517350",
    mint: "0xdaec2c27",
    mintCertificate: "0x87d47032"
  };

  const state = {
    account: null,
    context: null, /* { packedHex, score, klass, label, place, plotId, sourcesHash, latE6, lngE6, sourcesJson, circuitVersion } */
    lastDepositId: null,
    lastMode: "mock"
  };

  function $(id) { return document.getElementById(id); }
  const LOCKED_TOPIC = "0x162af536f661cc98c86c90f8ab3c01a6e9f28f15d612547b78aa3df3bada15be";
  const EXPLORER = "https://www.oklink.com/xlayer";

  function eth() { return global.okxwallet || global.ethereum; }
  function configured() { return !!(CFG.escrow && CFG.certificate); }

  function pad32(hex) {
    hex = hex.replace(/^0x/i, "").toLowerCase();
    return hex.padStart(64, "0");
  }
  function encAddr(a) {
    return pad32((a || "0x").replace(/^0x/i, ""));
  }
  function encUint(n) {
    return pad32(BigInt(n).toString(16));
  }
  function encBytes(hex) {
    const h = (hex || "0x").replace(/^0x/i, "").toLowerCase();
    const raw = h.length % 2 ? "0" + h : h;
    const len = raw.length / 2;
    const padded = raw + "0".repeat((64 - (raw.length % 64)) % 64);
    return encUint(len) + padded;
  }
  function encBytes32(h) {
    return pad32((h || "0x").replace(/^0x/i, ""));
  }
  function encInt256(n) {
    let v = BigInt(n);
    if (v < 0n) v = (1n << 256n) + v;
    return pad32(v.toString(16));
  }
  function encString(s) {
    const bytes = new TextEncoder().encode(s || "");
    let raw = "";
    for (let i = 0; i < bytes.length; i++) raw += bytes[i].toString(16).padStart(2, "0");
    const padded = raw + "0".repeat((64 - (raw.length % 64)) % 64);
    return encUint(bytes.length) + padded;
  }
  /* lock(address,bytes,uint8,uint64,address,uint256,bytes32,bytes32) */
  function encLock(beneficiary, packedHex, maxClass, deadline, token, amountWei, plotId, sourcesHash) {
    const head =
      encAddr(beneficiary) +
      encUint(8 * 32) +
      encUint(maxClass) +
      encUint(deadline) +
      encAddr(token) +
      encUint(amountWei) +
      encBytes32(plotId) +
      encBytes32(sourcesHash);
    return "0x" + SEL.lock.slice(2) + head + encBytes(packedHex);
  }
  function encClaim(id) { return "0x" + SEL.claim.slice(2) + encUint(id); }
  /* mint(bytes,bytes32,int32,int32,bytes32,string) */
  function encMint(packedHex, plotId, latE6, lngE6, sourcesHash, version) {
    const bins = encBytes(packedHex);
    const ver = encString(version);
    const head =
      encUint(6 * 32) +
      encBytes32(plotId) +
      encInt256(latE6) +
      encInt256(lngE6) +
      encBytes32(sourcesHash) +
      encUint(6 * 32 + bins.length / 2);
    return "0x" + SEL.mint.slice(2) + head + bins + ver;
  }

  function shortAddr(a) {
    if (!a) return "";
    return a.slice(0, 6) + "…" + a.slice(-4);
  }

  function setWalletLabel() {
    const el = $("escrow-wallet");
    if (!el) return;
    if (state.account) el.textContent = shortAddr(state.account);
    else el.textContent = configured() ? "No wallet connected" : "Mock mode — no wallet needed";
  }

  function setModePills() {
    document.querySelectorAll("[data-escrow-mode]").forEach((p) => {
      p.textContent = configured() ? "On-chain" : "Mock";
      p.classList.toggle("is-live", configured());
    });
  }

  function resultEl() { return $("escrow-result"); }

  function showResult(html, cls) {
    const el = resultEl();
    if (!el) return;
    el.className = "escrow-result" + (cls ? " " + cls : "");
    el.innerHTML = html;
  }

  function outcomeCopy(klass, maxClass) {
    const cap = CLASS_LABEL[maxClass] || String(maxClass);
    const got = CLASS_LABEL[klass] || String(klass);
    if (klass <= maxClass) {
      return "Class " + got + " is at or under the " + cap + " cap, so claim would pay the beneficiary.";
    }
    return "Class " + got + " is above the " + cap + " cap, so claim would refund the depositor.";
  }

  async function ensureChain() {
    const e = eth();
    const id = await e.request({ method: "eth_chainId" });
    if (parseInt(id, 16) === CFG.chainId) return;
    try {
      await e.request({ method: "wallet_switchEthereumChain", params: [{ chainId: CFG.chainIdHex }] });
    } catch (err) {
      if (err && (err.code === 4902 || err.code === -32603)) {
        await e.request({
          method: "wallet_addEthereumChain",
          params: [{
            chainId: CFG.chainIdHex,
            chainName: CFG.chainName,
            nativeCurrency: CFG.nativeCurrency,
            rpcUrls: CFG.rpcUrls,
            blockExplorerUrls: CFG.blockExplorerUrls
          }]
        });
      } else {
        throw err;
      }
    }
  }

  async function connect() {
    const e = eth();
    if (!e) {
      showResult("No injected EIP-1193 wallet was found. You can still run the mock demo below, or install a wallet before a live deposit.", "is-mock");
      return;
    }
    try {
      const accounts = await e.request({ method: "eth_requestAccounts" });
      state.account = accounts && accounts[0] ? accounts[0] : null;
      await ensureChain();
      setWalletLabel();
      showResult("Connected " + shortAddr(state.account) + " on X Layer (196)." + (configured() ? "" : " Escrow addresses are not set, so locks stay in mock mode and no transaction will be sent."));
    } catch (err) {
      showResult("Wallet request was rejected or failed: " + ((err && err.message) || err));
    }
  }

  function readAmountWei() {
    const raw = ($("escrow-amt") && $("escrow-amt").value) || CFG.defaultAmountOkb;
    const n = Number(raw);
    if (!isFinite(n) || n <= 0) throw new Error("Enter a positive OKB amount.");
    return BigInt(Math.round(n * 1e18));
  }

  function beneficiaryOf() {
    const typed = $("escrow-ben") && $("escrow-ben").value.trim();
    if (typed) return typed;
    if (state.account) return state.account;
    return "0x0000000000000000000000000000000000000001";
  }

  function requireContext() {
    if (state.context && state.context.packedHex) {
      if (!state.context.plotId || !state.context.sourcesHash) {
        throw new Error("This score is missing a plotId or sourcesHash, so it cannot be locked or minted.");
      }
      return state.context;
    }
    throw new Error("Score a place first so the deposit can be locked against packed bins, plotId and sourcesHash.");
  }

  function mockLock(maxClass) {
    const ctx = requireContext();
    const amt = ($("escrow-amt") && $("escrow-amt").value) || CFG.defaultAmountOkb;
    const ben = beneficiaryOf();
    const id = "mock-" + Date.now();
    const rec = {
      id: id,
      packedHex: ctx.packedHex,
      score: ctx.score,
      klass: ctx.klass,
      label: ctx.label,
      maxClass: maxClass,
      amount: amt,
      beneficiary: ben,
      place: ctx.place || "",
      when: new Date().toISOString()
    };
    try {
      const all = JSON.parse(localStorage.getItem("plotpass.escrow.mock") || "[]");
      all.push(rec);
      localStorage.setItem("plotpass.escrow.mock", JSON.stringify(all));
    } catch (e) { /* ignore quota */ }
    state.lastDepositId = id;
    state.lastMode = "mock";
    const claimBtn = $("btn-escrow-claim");
    if (claimBtn) claimBtn.hidden = false;
    showResult(
      "<strong>Mock lock</strong> — no transaction was sent, because the escrow address is not set yet. " +
      "Would lock <strong>" + amt + " OKB</strong> against " + (ctx.place || "this plot") +
      " (" + ctx.packedHex + ", plotId " + shortHash(ctx.plotId) + ", sourcesHash " + shortHash(ctx.sourcesHash) +
      ", score " + ctx.score + ", class " + ctx.label +
      ") with a <strong>" + CLASS_LABEL[maxClass] + " cap</strong>. " +
      outcomeCopy(ctx.klass, maxClass) +
      " After a tape-out and deploy, the same action calls <code>lock</code> then <code>claim</code>, and <code>claim</code> reads TapeOut <code>eval()</code>.",
      "is-mock"
    );
  }

  async function liveLock(maxClass) {
    const ctx = requireContext();
    if (!state.account) await connect();
    if (!state.account) throw new Error("Connect a wallet first.");
    await ensureChain();
    const amountWei = readAmountWei();
    const deadline = Math.floor(Date.now() / 1000) + CFG.defaultDays * 86400;
    const ben = beneficiaryOf();
    const data = encLock(ben, ctx.packedHex, maxClass, deadline, "0x0000000000000000000000000000000000000000", 0, ctx.plotId, ctx.sourcesHash);
    showResult("Confirm the lock in your wallet…");
    const txHash = await eth().request({
      method: "eth_sendTransaction",
      params: [{
        from: state.account,
        to: CFG.escrow,
        value: "0x" + amountWei.toString(16),
        data: data
      }]
    });
    showResult("Lock submitted. Transaction <code>" + txHash + "</code>. Waiting for a receipt…");
    const rec = await waitReceipt(txHash);
    if (rec.status === "0x0") throw new Error("Lock transaction reverted. See " + EXPLORER + "/tx/" + txHash);
    const id = parseLockedId(rec) || (await readNextId() - 1n);
    if (id == null || id <= 0n) throw new Error("Lock confirmed, but the deposit id was not in the receipt. Open " + EXPLORER + "/tx/" + txHash + " and enter the id before claiming.");
    state.lastDepositId = id.toString();
    state.lastMode = "live";
    const idInput = $("escrow-id");
    if (idInput) {
      idInput.value = state.lastDepositId;
      idInput.closest("label") && (idInput.closest("label").hidden = false);
    }
    const claimBtn = $("btn-escrow-claim");
    if (claimBtn) claimBtn.hidden = false;
    showResult(
      "Locked deposit <strong>#" + state.lastDepositId + "</strong> (" +
      ($("escrow-amt") && $("escrow-amt").value || CFG.defaultAmountOkb) + " OKB). " +
      "Transaction <a href=\"" + EXPLORER + "/tx/" + txHash + "\" target=\"_blank\" rel=\"noopener\"><code>" + txHash + "</code></a>. " +
      outcomeCopy(ctx.klass, maxClass) + " Press Claim when you are ready."
    );
  }

  async function waitReceipt(hash) {
    const e = eth();
    for (let i = 0; i < 80; i++) {
      const rec = await e.request({ method: "eth_getTransactionReceipt", params: [hash] });
      if (rec && rec.blockNumber) return rec;
      await new Promise(function (r) { setTimeout(r, 1500); });
    }
    throw new Error("Timed out waiting for " + hash);
  }
  function parseLockedId(rec) {
    const logs = rec.logs || [];
    const want = CFG.escrow.toLowerCase();
    for (let i = 0; i < logs.length; i++) {
      const lg = logs[i];
      const topics = lg.topics || [];
      if (topics[0] === LOCKED_TOPIC && (!lg.address || lg.address.toLowerCase() === want) && topics[1]) {
        return BigInt(topics[1]);
      }
    }
    return null;
  }
  async function readNextId() {
    const e = eth();
    const raw = await e.request({
      method: "eth_call",
      params: [{ to: CFG.escrow, data: "0x61b8ce8c" }, "latest"]
    });
    return BigInt(raw);
  }

  async function lock(maxClass) {
    try {
      if (configured()) await liveLock(maxClass);
      else mockLock(maxClass);
    } catch (err) {
      showResult("Could not lock: " + ((err && err.message) || err));
    }
  }

  function mockClaim() {
    const ctx = state.context;
    if (!ctx) {
      showResult("Score a place first.");
      return;
    }
    showResult(
      "<strong>Mock claim</strong> — no transaction was sent. " + outcomeCopy(ctx.klass, ctx._maxClass != null ? ctx._maxClass : 2) +
      " On chain, <code>claim</code> is a state-changing call that reads <code>eval(circuitId, packedBins)</code> as a view, then pays the beneficiary or refunds the depositor. After the deadline it always refunds."
    );
  }

  async function liveClaim() {
    if (!state.account) await connect();
    const idStr = (($("escrow-id") && $("escrow-id").value.trim()) || state.lastDepositId || "").toString();
    if (!idStr) throw new Error("No deposit id yet. Lock first, or enter the id from the lock receipt.");
    const data = encClaim(idStr);
    showResult("Confirm the claim in your wallet…");
    const txHash = await eth().request({
      method: "eth_sendTransaction",
      params: [{ from: state.account, to: CFG.escrow, data: data }]
    });
    showResult("Claim submitted for deposit #" + idStr + ". Transaction <a href=\"" + EXPLORER + "/tx/" + txHash + "\" target=\"_blank\" rel=\"noopener\"><code>" + txHash + "</code></a>. Waiting for a receipt…");
    const rec = await waitReceipt(txHash);
    if (rec.status === "0x0") throw new Error("Claim transaction reverted. See " + EXPLORER + "/tx/" + txHash);
    showResult("Claim confirmed for deposit #" + idStr + ". Transaction <a href=\"" + EXPLORER + "/tx/" + txHash + "\" target=\"_blank\" rel=\"noopener\"><code>" + txHash + "</code></a>.");
  }

  async function claim() {
    try {
      if (configured()) await liveClaim();
      else mockClaim();
    } catch (err) {
      showResult("Could not claim: " + ((err && err.message) || err));
    }
  }

  function mockMint() {
    const ctx = requireContext();
    showResult(
      "<strong>Mock certificate mint</strong> — no transaction was sent. A live mint would call TapeOut <code>eval()</code> and store circuit ID and version, packed bins, plotId " +
      shortHash(ctx.plotId) + ", sourcesHash " + shortHash(ctx.sourcesHash) + ", score " +
      ctx.score + " and class " + ctx.label + " on a PlotPass ERC-721.",
      "is-mock"
    );
  }

  async function liveMint() {
    const ctx = requireContext();
    if (!state.account) await connect();
    const data = encMint(ctx.packedHex, ctx.plotId, ctx.latE6, ctx.lngE6, ctx.sourcesHash, ctx.circuitVersion || "plotpass-score.v1");
    showResult("Confirm the certificate mint in your wallet…");
    const txHash = await eth().request({
      method: "eth_sendTransaction",
      params: [{ from: state.account, to: CFG.certificate, data: data }]
    });
    showResult("Mint submitted. Transaction <a href=\"" + EXPLORER + "/tx/" + txHash + "\" target=\"_blank\" rel=\"noopener\"><code>" + txHash + "</code></a>. Waiting for a receipt…");
    const rec = await waitReceipt(txHash);
    if (rec.status === "0x0") throw new Error("Mint transaction reverted. See " + EXPLORER + "/tx/" + txHash);
    showResult("Certificate minted. Transaction <a href=\"" + EXPLORER + "/tx/" + txHash + "\" target=\"_blank\" rel=\"noopener\"><code>" + txHash + "</code></a>.");
  }

  async function mint() {
    try {
      if (configured()) await liveMint();
      else mockMint();
    } catch (err) {
      showResult("Could not mint: " + ((err && err.message) || err));
    }
  }

  function shortHash(h) {
    if (!h) return "—";
    const s = String(h);
    if (s.length <= 18) return s;
    return s.slice(0, 10) + "…" + s.slice(-6);
  }

  function setContext(ctx) {
    state.context = ctx || null;
    const meta = $("escrow-context");
    if (meta && ctx) {
      meta.textContent = (ctx.place || "Selected point") + " · " +
        (ctx.packedHex || "—") + " · score " + ctx.score + " · " + ctx.label +
        (ctx.plotId ? " · plotId " + shortHash(ctx.plotId) : "") +
        (ctx.sourcesHash ? " · sourcesHash " + shortHash(ctx.sourcesHash) : "");
    }
  }

  function bind() {
    setModePills();
    setWalletLabel();
    const amt = $("escrow-amt");
    if (amt && !amt.value) amt.value = CFG.defaultAmountOkb;
    const c = $("btn-escrow-connect");
    if (c) c.addEventListener("click", function () { connect(); });
    const hi = $("btn-lock-high");
    if (hi) hi.addEventListener("click", function () { lock(2); });
    const mo = $("btn-lock-mod");
    if (mo) mo.addEventListener("click", function () { lock(1); });
    const cl = $("btn-escrow-claim");
    if (cl) cl.addEventListener("click", function () { claim(); });
    const mi = $("btn-escrow-mint");
    if (mi) mi.addEventListener("click", function () { mint(); });
  }

  global.PlotPass = global.PlotPass || {};
  global.PlotPass.escrow = { CFG, setContext, bind, connect, lock, claim, mint, encLock, encMint };
})(window);
