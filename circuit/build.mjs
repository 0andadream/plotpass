#!/usr/bin/env node
/**
 * PlotPass scoring circuit
 *   score = 2*slope + rain + soil + water + 2*disturbed   (0..17, 5 bits)
 *   class: 0 Low (0-4), 1 Moderate (5-8), 2 High (9-12), 3 Severe (13-17)
 *
 * Inputs, LSB first (TapeOut packing: bit i is (byte[i>>3] >> (i&7)) & 1):
 *   0..1 slope, 2..3 rain, 4..5 soil, 6..7 water, 8 disturbed
 * Outputs, LSB first:
 *   0..4 score, 5..6 class
 *
 * Netlist: NAND-only. Signal 0 = const0, 1 = const1, inputs start at 2.
 * NAND encoding: 0x00 || a:u24le-or-be?  Cerebr says `00 a:u24 b:u24`.
 * Need endianness of u24. Typical TapeOut is little-endian u24 (hardline: 7-byte cells opcode | left uint24 | right uint24).
 * I'll emit big-endian first and also document; Cerebr example AND:
 *   0x0000000300000200000004000004
 *   NAND(input0, input1) then NAND of that with itself.
 *   input0 = 2, input1 = 3, first NAND out = 4, then NAND(4,4) = AND.
 *   00 000003 000002  00 000004 000004
 *   That's BIG-ENDIAN u24! a=3, b=2 for first gate. Wait input0=2, input1=3, they wrote NAND(3,2)?
 *   "NAND(input0, input1) then NAND of that with itself"
 *   00000003 = 3 = input1, 00000002 = 2 = input0. Order a,b doesn't matter for NAND.
 *   So u24 is big-endian.
 */

import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = dirname(fileURLToPath(import.meta.url));

export function referenceScore({ slope, rain, soil, water, disturbed }) {
  const s = slope & 3, r = rain & 3, t = soil & 3, w = water & 3, d = disturbed ? 1 : 0;
  const score = 2 * s + r + t + w + 2 * d;
  let klass;
  if (score <= 4) klass = 0;
  else if (score <= 8) klass = 1;
  else if (score <= 12) klass = 2;
  else klass = 3;
  return { score, klass };
}

export function unpackInputs(bits) {
  return {
    slope: bits & 3,
    rain: (bits >> 2) & 3,
    soil: (bits >> 4) & 3,
    water: (bits >> 6) & 3,
    disturbed: (bits >> 8) & 1,
  };
}

export function packInputs({ slope, rain, soil, water, disturbed }) {
  return (slope & 3) | ((rain & 3) << 2) | ((soil & 3) << 4) | ((water & 3) << 6) | ((disturbed ? 1 : 0) << 8);
}

export function packOutputs({ score, klass }) {
  return (score & 31) | ((klass & 3) << 5);
}

export function packBitsToBytes(value, nBits) {
  const n = Math.ceil(nBits / 8);
  const out = new Uint8Array(n);
  for (let i = 0; i < nBits; i++) {
    if ((value >> i) & 1) out[i >> 3] |= 1 << (i & 7);
  }
  return out;
}

export function unpackBitsFromBytes(bytes, nBits) {
  let v = 0;
  for (let i = 0; i < nBits; i++) {
    const b = bytes[i >> 3] ?? 0;
    if ((b >> (i & 7)) & 1) v |= 1 << i;
  }
  return v;
}

/** NAND netlist builder */
class Net {
  constructor(nIn) {
    this.nIn = nIn;
    this.next = 2 + nIn;
    this.gates = [];
  }
  in(i) { return 2 + i; }
  nand(a, b) {
    if (a === 0 || b === 0) return 1;          // NAND(0, x) = 1
    if (a === 1 && b === 1) return 0;          // NAND(1, 1) = 0
    if (a === 1) return this.not(b);
    if (b === 1) return this.not(a);
    const out = this.next++;
    this.gates.push([a, b, out]);
    return out;
  }
  not(a) {
    if (a === 0) return 1;
    if (a === 1) return 0;
    const out = this.next++;
    this.gates.push([a, a, out]);
    return out;
  }
  and(a, b) {
    if (a === 0 || b === 0) return 0;
    if (a === 1) return b;
    if (b === 1) return a;
    if (a === b) return a;
    const n = this.nand(a, b);
    return this.nand(n, n);
  }
  or(a, b) {
    if (a === 1 || b === 1) return 1;
    if (a === 0) return b;
    if (b === 0) return a;
    if (a === b) return a;
    return this.nand(this.not(a), this.not(b));
  }
  xor(a, b) {
    if (a === 0) return b;
    if (b === 0) return a;
    if (a === 1) return this.not(b);
    if (b === 1) return this.not(a);
    if (a === b) return 0;
    const t = this.nand(a, b);
    return this.nand(this.nand(a, t), this.nand(b, t));
  }
  /** Full adder → {sum, cout} */
  fa(a, b, cin) {
    const s1 = this.xor(a, b);
    const sum = this.xor(s1, cin);
    const c1 = this.and(a, b);
    const c2 = this.and(s1, cin);
    const cout = this.or(c1, c2);
    return { sum, cout };
  }
  ha(a, b) {
    return { sum: this.xor(a, b), cout: this.and(a, b) };
  }
  /** bits[0] is LSB. Add two bit arrays, return sum bits (LSB first) of width. */
  add(aBits, bBits) {
    const n = Math.max(aBits.length, bBits.length);
    const sum = [];
    let c = null;
    for (let i = 0; i < n; i++) {
      const A = aBits[i] ?? 0;
      const B = bBits[i] ?? 0;
      if (c == null) {
        const h = this.ha(A, B);
        sum.push(h.sum);
        c = h.cout;
      } else {
        const f = this.fa(A, B, c);
        sum.push(f.sum);
        c = f.cout;
      }
    }
    sum.push(c);
    return sum;
  }
  /** unsigned aBits >= n, aBits LSB first, width 5 */
  gteConst(aBits, n) {
    // a >= n  iff  a > (n-1)  for n>0; n=0 is const1
    if (n <= 0) return 1;
    return this.gtConst(aBits, n - 1);
  }
  gtConst(aBits, n) {
    // compare from MSB
    const w = aBits.length;
    const nBits = [];
    for (let i = 0; i < w; i++) nBits.push((n >> i) & 1);
    // gt = OR over i of (a[i]=1 and n[i]=0 and a,n equal on all higher bits)
    let eqHigher = 1; // const1
    let gt = 0; // const0
    for (let i = w - 1; i >= 0; i--) {
      const a = aBits[i];
      if (nBits[i] === 0) {
        // a=1 and eqHigher
        const term = eqHigher === 1 ? a : this.and(a, eqHigher);
        gt = gt === 0 ? term : this.or(gt, term);
        // eq continues only if a=0: eqHigher = eqHigher AND NOT a
        eqHigher = eqHigher === 1 ? this.not(a) : this.and(eqHigher, this.not(a));
      } else {
        // n[i]=1: cannot be greater at this bit; eq continues if a=1
        eqHigher = eqHigher === 1 ? a : this.and(eqHigher, a);
      }
    }
    return gt;
  }

  encodeNetlist() {
    // big-endian u24, opcode 0x00
    const buf = Buffer.alloc(this.gates.length * 7);
    this.gates.forEach((g, i) => {
      const [a, b] = g;
      const o = i * 7;
      buf[o] = 0x00;
      buf[o + 1] = (a >> 16) & 0xff;
      buf[o + 2] = (a >> 8) & 0xff;
      buf[o + 3] = a & 0xff;
      buf[o + 4] = (b >> 16) & 0xff;
      buf[o + 5] = (b >> 8) & 0xff;
      buf[o + 6] = b & 0xff;
    });
    return buf;
  }

  simulate(inputBits) {
    // inputBits: array of 0/1 length nIn
    const val = new Map();
    val.set(0, 0);
    val.set(1, 1);
    for (let i = 0; i < this.nIn; i++) val.set(2 + i, inputBits[i] & 1);
    for (const [a, b, out] of this.gates) {
      const va = val.get(a);
      const vb = val.get(b);
      if (va == null || vb == null) throw new Error(`bad signal ${a},${b}`);
      val.set(out, (va & vb) ? 0 : 1);
    }
    return val;
  }
}

export function buildCircuit() {
  const NIN = 9;
  const net = new Net(NIN);
  const s0 = net.in(0), s1 = net.in(1);
  const r0 = net.in(2), r1 = net.in(3);
  const t0 = net.in(4), t1 = net.in(5);
  const w0 = net.in(6), w1 = net.in(7);
  const d  = net.in(8);

  // 2*slope = {0, s0, s1}  (LSB first)
  const twoSlope = [0, s0, s1];
  // rain, soil, water as 2-bit
  const rain = [r0, r1];
  const soil = [t0, t1];
  const water = [w0, w1];
  // 2*disturbed = {0, d}
  const twoD = [0, d];

  let acc = net.add(twoSlope, rain);      // up to 6+3=9
  acc = net.add(acc, soil);               // up to 12
  acc = net.add(acc, water);              // up to 15
  acc = net.add(acc, twoD);               // up to 17
  // take 5 LSBs (max 17)
  const scoreBits = acc.slice(0, 5);

  const gte5 = net.gteConst(scoreBits, 5);
  const gte9 = net.gteConst(scoreBits, 9);
  const gte13 = net.gteConst(scoreBits, 13);
  // c1 = gte9; c0 = (gte5 & !gte9) | gte13
  const mid = net.and(gte5, net.not(gte9));
  const c0 = net.or(mid, gte13);
  const c1 = gte9;

  /* TapeOut eval() reads the last nOut element signals. Invert all seven
     architectural outputs first, then invert them again, so the identity
     bits are exactly the last seven signals in the netlist. */
  const raw = [scoreBits[0], scoreBits[1], scoreBits[2], scoreBits[3], scoreBits[4], c0, c1];
  const inverted = raw.map((id) => net.nand(id, id));
  const hooked = inverted.map((id) => net.nand(id, id));
  return { net, outputs: hooked, nIn: NIN, nOut: 7 };
}

export function toBlif({ net, outputs }) {
  const inNames = ["s0", "s1", "r0", "r1", "t0", "t1", "w0", "w1", "d"];
  const outNames = ["y0", "y1", "y2", "y3", "y4", "c0", "c1"];
  const sig = (id) => {
    if (id === 0) return "const0";
    if (id === 1) return "const1";
    if (id >= 2 && id < 2 + net.nIn) return inNames[id - 2];
    const g = net.gates.findIndex((x) => x[2] === id);
    if (g >= 0) return `n${id}`;
    return `s${id}`;
  };
  const lines = [];
  lines.push("# PlotPass erosion-risk scoring circuit");
  lines.push("# score = 2*slope + rain + soil + water + 2*disturbed");
  lines.push("# class: 0=Low(0-4) 1=Moderate(5-8) 2=High(9-12) 3=Severe(13-17)");
  lines.push("# Import this BLIF into the tapeout.net canvas, then tape out on an X Layer processor.");
  lines.push(".model plotpass_score");
  lines.push(`.inputs ${inNames.join(" ")}`);
  lines.push(`.outputs ${outNames.join(" ")}`);
  lines.push(".names const0");
  lines.push(".names const1");
  lines.push("1");
  for (const [a, b, out] of net.gates) {
    const oname = sig(out);
    lines.push(`.names ${sig(a)} ${sig(b)} ${oname}`);
    lines.push("0- 1");
    lines.push("-0 1");
  }
  // hook outputs: if an output is not already a named gate, add a buffer (NAND-NAND)
  outputs.forEach((id, i) => {
    const src = sig(id);
    const dst = outNames[i];
    if (src !== dst) {
      // identity via names
      lines.push(`.names ${src} ${dst}`);
      lines.push("1 1");
    }
  });
  lines.push(".end");
  lines.push("");
  return lines.join("\n");
}

function runTests() {
  const { net, outputs, nIn, nOut } = buildCircuit();
  let fail = 0;
  const N = 1 << nIn;
  for (let bits = 0; bits < N; bits++) {
    const inp = unpackInputs(bits);
    const ref = referenceScore(inp);
    const inputArr = [];
    for (let i = 0; i < nIn; i++) inputArr.push((bits >> i) & 1);
    const sim = net.simulate(inputArr);
    const gotScore = outputs.slice(0, 5).reduce((acc, id, i) => acc | ((sim.get(id) & 1) << i), 0);
    const gotKlass = outputs.slice(5, 7).reduce((acc, id, i) => acc | ((sim.get(id) & 1) << i), 0);
    if (gotScore !== ref.score || gotKlass !== ref.klass) {
      fail++;
      if (fail <= 8) {
        console.error("FAIL", inp, "ref", ref, "got", { score: gotScore, klass: gotKlass });
      }
    }
  }
  const packedOk = (() => {
    const t = packInputs({ slope: 3, rain: 0, soil: 2, water: 1, disturbed: 1 });
    const u = unpackInputs(t);
    const r = referenceScore(u);
    // Palisades example: 2*3+0+2+1+2 = 11, class High=2
    return t === (3 | 0 | (2 << 4) | (1 << 6) | (1 << 8)) && r.score === 11 && r.klass === 2;
  })();
  const nl = net.encodeNetlist();
  console.log(JSON.stringify({
    ok: fail === 0 && packedOk,
    combinations: N,
    failures: fail,
    packedExampleOk: packedOk,
    nIn, nOut,
    gates: net.gates.length,
    netlistBytes: nl.length,
    netlistHex: "0x" + nl.toString("hex"),
  }, null, 2));
  if (fail || !packedOk) process.exit(1);

  const built = { net, outputs, nIn, nOut };
  writeFileSync(join(ROOT, "plotpass-score.blif"), toBlif(built));
  writeFileSync(join(ROOT, "plotpass-score.netlist.json"), JSON.stringify({
    nIn, nOut,
    gates: net.gates.length,
    formula: "score = 2*slope + rain + soil + water + 2*disturbed",
    classBands: { 0: "Low 0-4", 1: "Moderate 5-8", 2: "High 9-12", 3: "Severe 13-17" },
    inputBits: {
      0: "slope LSB", 1: "slope MSB",
      2: "rain LSB", 3: "rain MSB",
      4: "soil LSB", 5: "soil MSB",
      6: "water LSB", 7: "water MSB",
      8: "disturbed",
    },
    outputBits: { 0: "score0", 1: "score1", 2: "score2", 3: "score3", 4: "score4", 5: "class0", 6: "class1" },
    packing: "LSB-first per byte: bit i is (byte[i>>3] >> (i&7)) & 1",
    netlistEncoding: "NAND 0x00 + a:u24be + b:u24be; signals 0=const0, 1=const1, inputs start at 2",
    netlistHex: "0x" + nl.toString("hex"),
    examplePalisades: { slope: 3, rain: 0, soil: 2, water: 1, disturbed: 1, score: 11, klass: 2, inputHex: "0x" + Buffer.from(packBitsToBytes(packInputs({ slope: 3, rain: 0, soil: 2, water: 1, disturbed: 1 }), 9)).toString("hex") },
  }, null, 2));
  writeFileSync(join(ROOT, "plotpass-score.md"), `# PlotPass scoring circuit

Formula: \`score = 2×slope + rain + soil + water + 2×disturbed\`.

- Score is 0–17 (5 bits).
- Class: Low 0–4, Moderate 5–8, High 9–12, Severe 13–17 (2 bits).
- ${net.gates.length} NAND gates, ${nIn} inputs, ${nOut} outputs. Combinational (no LATCH).
- All ${N} input combinations match the JavaScript reference model.

## Import and tape-out (Matt does the wallet step)

1. Open the canvas at [tapeout.net](https://www.tapeout.net/).
2. Import \`plotpass-score.blif\`.
3. Simulate a few vectors (the Palisades example: slope=3, rain=0, soil=2, water=1, disturbed=1 → score 11, class High).
4. Tape out on an **existing X Layer processor** (do not create a new processor). Fee is read live; Cerebr documented \`TAPEOUT_FEE() = 0.0013 OKB\` exactly, plus transistors burned one-per-NAND and gas in OKB.
5. Send back the **processor (circuits) contract address** and the **circuit ID**.

## X Layer call (read-only)

- Chain ID 196. Factory: \`0x1f09DAeFA827f02CBb40967cc91b259763760761\`.
- On the processor's *circuits* contract: \`eval(uint256 circuitId, bytes inputs) returns (bytes)\`, selector \`0x934d06ea\`.
- Bits packed LSB-first per byte (TapeOut verified).
- \`eval\` is a free view call: no wallet, no gas.

The netlist bytes are in \`plotpass-score.netlist.json\`.
`);
}

if (import.meta.url === `file://${process.argv[1]}`) runTests();
