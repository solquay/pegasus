/** The local page. One string so nothing has to be found on disk. */
export const uiHtml = (dry: boolean, network: string): string => `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>pegasus</title>
<style>
:root{color-scheme:dark;--bg:#0d0f12;--card:#12151b;--line:#1e2430;--ink:#e7e9ee;--muted:#8b94a7;--blue:#3b6ef6;--warn:#e0b26a;--bad:#f08a8a}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--ink);font:14px/1.55 ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;-webkit-font-smoothing:antialiased}
.wrap{max-width:880px;margin:0 auto;padding:20px 18px 64px}
header{display:flex;align-items:center;gap:10px;margin-bottom:16px}
.logo{width:26px;height:26px;border-radius:9px;background:conic-gradient(from 210deg,#3b6ef6,#7ea6ff,#2a3344,#3b6ef6)}
.brand{font-weight:650;letter-spacing:.2px;flex:1}
.net{font-size:12px;color:var(--muted);display:flex;align-items:center;gap:6px}
.dot{width:7px;height:7px;border-radius:999px;background:#3ecf8e}
.dot.dry{background:var(--warn)}
.tag{font-size:11px;padding:3px 8px;border-radius:999px;background:#1b2130;color:#9aa4b8;border:1px solid #232c3d}
.tag.dry{background:#2a2113;color:var(--warn);border-color:#3a2d16}
.cols{display:block}
.card{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:16px;margin-bottom:14px}
h2.label{font-size:12px;text-transform:uppercase;letter-spacing:.07em;color:var(--muted);margin:0 0 10px;font-weight:600}
.row{display:flex;gap:8px;align-items:center}
.ident{width:26px;height:26px;border-radius:8px;flex:0 0 auto;background:conic-gradient(from 30deg,#2a3344,#3b6ef6,#7ea6ff,#2a3344)}
.addr{font:12.5px/1.5 ui-monospace,SFMono-Regular,Menlo,monospace;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:#cfd6e4;flex:1}
.bal{font-size:28px;font-weight:650;font-variant-numeric:tabular-nums;margin-top:12px}
.bal .u{font-size:13px;color:var(--muted);font-weight:500}
button{font:inherit;border-radius:10px;border:1px solid #2a3344;background:#1a2130;color:var(--ink);padding:9px 13px;cursor:pointer;transition:background .12s}
button:hover{background:#212a3c}
button:focus-visible{outline:2px solid #7ea6ff;outline-offset:2px}
button.primary{background:var(--blue);border-color:var(--blue);color:#fff;font-weight:600}
button.primary:hover{background:#2f5fe0}
button.ghost{background:transparent}
button:disabled{opacity:.55;cursor:progress}
.field{position:relative}
.field .unit{position:absolute;right:10px;top:50%;transform:translateY(-50%);font-size:12px;color:var(--muted);pointer-events:none}
input{width:100%;font:inherit;background:#0d1016;border:1px solid #232c3b;border-radius:10px;padding:10px 12px;color:var(--ink);font-variant-numeric:tabular-nums}
input:focus{border-color:#3a4a63;outline:none}
.field input{padding-right:52px}
.grid2{display:grid;grid-template-columns:1fr;gap:8px}
.quote{font-size:13px;color:var(--muted);margin-top:10px;font-variant-numeric:tabular-nums}
.quote b{color:var(--ink);font-weight:600}
.quote .hi{color:var(--warn)}
.err{color:var(--bad);font-size:13px;min-height:19px;margin-top:4px}
.quote:empty,.err:empty{min-height:0;margin-top:0}
.list{margin:0;padding:0;list-style:none;font-size:13px}
.list li{display:flex;justify-content:space-between;gap:10px;padding:8px 0;border-bottom:1px solid #1a2029;color:#c2cad9}
.list li:last-child{border-bottom:0}
.list .amt{font-variant-numeric:tabular-nums;color:var(--muted)}
.list li.dry{opacity:.62}
.muted{color:var(--muted);font-size:12.5px}
.hint{font-size:12px;color:var(--muted);margin-top:8px}
.hidden{display:none}
a{color:#7ea6ff}
footer{margin-top:22px;font-size:12px;color:#6c7587}
.scrim{position:fixed;inset:0;background:rgba(5,7,10,.66);display:flex;align-items:center;justify-content:center;padding:20px;z-index:9}
.modal{background:#141820;border:1px solid #26303f;border-top:2px solid var(--blue);max-width:420px;border-radius:16px;padding:18px;width:100%;max-width:400px;box-shadow:0 20px 60px rgba(0,0,0,.5)}
.modal h3{margin:0 0 12px;font-size:15.5px}
.dl{display:grid;grid-template-columns:auto 1fr;gap:6px 16px;margin:0 0 14px;font-size:13px}
.dl dt{color:var(--muted)}
.dl dd{margin:0;text-align:right;font-variant-numeric:tabular-nums}
.dl dd.warn{color:var(--warn)}
.modal .row{justify-content:flex-end;margin-top:4px}
.ok{color:#3ecf8e;font-size:12.5px;min-height:18px}
@media(min-width:900px){
  .cols{display:grid;grid-template-columns:1.15fr .85fr;gap:14px;align-items:start}
  .side{position:sticky;top:16px}
  .grid2{grid-template-columns:1fr 1fr}
}
</style></head>
<body data-dry="${dry ? "true" : "false"}"><div class="wrap">
<header>
  <div class="logo" aria-hidden="true"></div>
  <div class="brand">pegasus</div>
  <div class="net"><span class="dot ${dry ? "dry" : ""}"></span>${dry ? "dry run" : network}</div>
  <div class="tag ${dry ? "dry" : ""}">${dry ? "nothing sent" : "live"}</div>
</header>

<div class="cols">
<div class="main">
  <section class="card">
    <h2 class="label">Swap</h2>
    <div class="grid2">
      <div class="field"><input id="amount" inputmode="decimal" value="0.01" aria-label="Amount"><span class="unit" id="unit">SOL</span></div>
      <div class="field"><input id="mint" value="USDC" aria-label="Token or mint address" placeholder="Token or mint"><span class="unit">→</span></div>
    </div>
    <div class="row" style="margin-top:10px">
      <div class="field" style="width:96px"><input id="slip" inputmode="decimal" value="0.5" aria-label="Slippage percent"><span class="unit">%</span></div>
      <span class="muted">slip</span>
      <button id="quote" class="ghost" style="margin-left:auto">Quote</button>
      <button id="sell" class="ghost">Sell</button>
      <button id="buy" class="primary" style="margin-left:auto">Buy</button>
    </div>
    <div class="quote" id="quoteOut" aria-live="polite"></div>
    <div class="err" id="err" aria-live="polite"></div>
  </section>

  <section class="card">
    <h2 class="label">Protect a position</h2>
    <div class="grid2">
      <div class="field"><input id="pct" inputmode="decimal" value="5" aria-label="Percent"><span class="unit">%</span></div>
      <div class="row">
        <button id="sl" style="flex:1">Stop-loss</button>
        <button id="tp" style="flex:1">Take profit</button>
      </div>
    </div>
    <div class="hint" id="rules">no rules armed</div>
  </section>

  <section class="card">
    <h2 class="label">Withdraw</h2>
    <div class="grid2">
      <div class="field"><input id="wamount" inputmode="decimal" aria-label="Amount to withdraw" placeholder="Amount"><span class="unit">SOL</span></div>
      <div><div class="muted" style="margin:2px 0 4px">To</div><input id="waddr" aria-label="Destination address" placeholder="destination address"></div>
    </div>
    <div class="row" style="margin-top:10px">
      <button id="wmax" class="ghost">Max</button>
      <button id="withdraw" class="primary">Withdraw</button>
    </div>
    <div class="err" id="werr" aria-live="polite"></div>
  </section>
</div>

<div class="side">
  <section class="card">
    <h2 class="label">Your wallet</h2>
    <div class="row">
      <div class="ident" aria-hidden="true"></div>
      <div class="addr" id="addr" title="…">…</div>
      <button id="copy" class="ghost" aria-label="Copy address">Copy</button>
    </div>
    <div class="ok" id="copied"></div>
    <div class="bal"><span id="sol">0</span> <span class="u">SOL</span></div>
    <div class="muted" id="usd"></div>
    <div style="margin-top:12px"><button id="fund" style="width:100%">Fund from another coin →</button></div>
  </section>

  <section class="card">
    <h2 class="label">History</h2>
    <div class="err" id="herr" aria-live="polite"></div>
    <ul class="list" id="hist"><li class="muted">nothing yet</li></ul>
  </section>
</div>
</div>

<footer>Local page, keys stay on this machine.</footer>
</div>

<div class="scrim hidden" id="scrim">
  <div class="modal" role="dialog" aria-modal="true" aria-labelledby="mTitle">
    <h3 id="mTitle">Confirm</h3>
    <dl class="dl" id="mDl"></dl>
    <p id="mBody" class="muted" style="margin:0 0 12px"></p>
    <p class="ok" id="mDry"></p>
    <div class="row">
      <button class="ghost" id="mCancel">Cancel</button>
      <button class="primary" id="mGo">Confirm</button>
    </div>
  </div>
</div>
<script>
const $ = (id) => document.getElementById(id);
let address = "";
let side = "buy";
let sending = false;
const slip = () => Math.round(Math.max(0.1, Number(localStorage.getItem("slip") || 0.5)) * 100);

const j = (p, body) => fetch(p, body ? {method:"POST", headers:{"content-type":"application/json"}, body:JSON.stringify(body)} : {}).then(async r => {
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || r.statusText);
  return d;
});

function short(a){ return a.slice(0,4) + "…" + a.slice(-4); }

async function refresh(){
  try {
    const s = await j("/api/state");
    address = s.address;
    $("addr").textContent = short(s.address);
    $("addr").title = s.address;
    $("sol").textContent = s.balance;
    $("usd").textContent = s.usd ? "$" + Number(s.usd).toFixed(2) : "";
    $("rules").textContent = s.rules.length ? s.rules.map(r => r.kind + " " + r.pct + "% " + r.symbol).join(" · ") : "no rules armed";
    const h = $("hist");
    h.innerHTML = "";
    if (!s.history.length) h.innerHTML = '<li class="muted">nothing yet</li>';
    for (const t of s.history.slice(-8).reverse()) {
      const li = document.createElement("li");
      if (t.dry) li.className = "dry";
      li.innerHTML = '<span>' + t.at.slice(11,16) + " " + t.side + " " + t.symbol + '</span><span class="amt">' + (t.amountOut || "") + '</span>';
      h.appendChild(li);
    }
  } catch (e) { $("herr").textContent = e.message; }
}

$("copy").onclick = async () => {
  try { await navigator.clipboard.writeText(address); $("copied").textContent = "copied"; setTimeout(() => $("copied").textContent = "", 1800); }
  catch { $("copied").textContent = "copy failed"; }
};

function setSide(s){
  side = s;
  $("unit").textContent = s === "buy" ? "SOL" : "tokens";
  $("quoteOut").textContent = "";
  $("err").textContent = "";
}
$("buy").onclick = () => setSide("buy");
$("sell").onclick = () => setSide("sell");

async function quoteNow(){
  const q = await j("/api/quote", {amount: Number($("amount").value), mint: $("mint").value, slippage: slip()});
  $("quoteOut").innerHTML = q.in + " SOL → <b>" + q.out + " " + q.symbol + "</b> · " + q.route +
    ' · impact <span class="' + (Number(q.impact) > 1 ? "hi" : "") + '">' + Number(q.impact).toFixed(2) + "%</span>";
  return q;
}

$("quote").onclick = async () => { $("err").textContent = ""; try { await quoteNow(); } catch (e) { $("err").textContent = e.message; } };

let pending = null;
function openConfirm(title, rows, label, note, action){
  $("mTitle").textContent = title;
  $("mDl").innerHTML = rows.map(([k, v, warn]) => "<dt>" + k + "</dt><dd" + (warn ? ' class="warn"' : "") + ">" + v + "</dd>").join("");
  $("mBody").textContent = note;
  $("mDry").textContent = document.body.dataset.dry === "true" ? "Dry run, nothing is sent." : "";
  $("mGo").textContent = label;
  pending = action;
  $("scrim").classList.remove("hidden");
  $("mGo").focus();
}
function closeConfirm(){ $("scrim").classList.add("hidden"); pending = null; }

$("mCancel").onclick = closeConfirm;
$("scrim").onclick = (e) => { if (e.target === $("scrim")) closeConfirm(); };
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") closeConfirm();
  if (e.key === "Tab" && !$("scrim").classList.contains("hidden")) {
    const f = [...$("scrim").querySelectorAll("button")];
    const i = f.indexOf(document.activeElement);
    if (e.shiftKey && i === 0) { e.preventDefault(); f[f.length - 1].focus(); }
    if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
  }
});

$("mGo").onclick = async () => {
  const action = pending;
  closeConfirm();
  if (!action || sending) return;
  sending = true;
  for (const id of ["buy", "sell", "withdraw"]) $(id).disabled = true;
  $("quoteOut").textContent = "sending…";
  try { await action(); }
  catch (e) { $("err").textContent = e.message; }
  finally {
    sending = false;
    for (const id of ["buy", "sell", "withdraw"]) $(id).disabled = false;
  }
};

$("buy").onclick = async () => {
  setSide("buy");
  try {
    const q = await quoteNow();
    openConfirm("Swap to " + q.symbol, [
      ["You pay", $("amount").value + " SOL"],
      ["You receive", "≈ " + q.out + " " + q.symbol],
      ["Route", q.route],
      ["Price impact", Number(q.impact).toFixed(2) + "%", Number(q.impact) > 1],
    ], "Swap", dry_note(), async () => {
      const fresh = await j("/api/quote", {amount: Number($("amount").value), mint: $("mint").value, slippage: slip()});
      const drift = Math.abs(Number(fresh.out) - Number(q.out)) / Math.max(1, Number(q.out));
      if (drift > 0.01) throw new Error("price moved " + (drift * 100).toFixed(1) + "%, check the quote again");
      await j("/api/buy", {amount: Number($("amount").value), mint: $("mint").value, slippage: slip()});
      $("quoteOut").textContent = "sent";
      refresh();
    });
  } catch (e) { $("err").textContent = e.message; }
};

$("sell").onclick = () => {
  setSide("sell");
  const amount = $("amount").value;
  const mint = $("mint").value;
  openConfirm("Sell " + mint, [["You sell", amount + " " + mint], ["You receive", "SOL"]],
    "Sell", "Proceeds go to your SOL balance.", async () => {
      await j("/api/sell", {amount: Number(amount), mint, slippage: slip()});
      $("quoteOut").textContent = "sold";
      refresh();
    });
};

function dry_note(){ return "${dry ? "Dry run: nothing is sent." : "This is a real transaction."}"; }

$("sl").onclick = () => rule("sl");
$("tp").onclick = () => rule("tp");
function rule(kind){
  const pct = $("pct").value;
  openConfirm((kind === "sl" ? "Stop-loss " : "Take profit ") + pct + "%",
    [["Rule", kind === "sl" ? "sell if it drops" : "sell if it gains"], ["Percent", pct + "%"]],
    "Arm rule", "Fires once, then disarms.", () => j("/api/rule", {kind, pct: Number(pct)}).then(refresh));
}

$("wmax").onclick = async () => {
  const s = await j("/api/state");
  $("wamount").value = Math.max(0, s.balance - 0.001).toFixed(6);
};

$("withdraw").onclick = () => {
  const amount = Number($("wamount").value);
  const to = $("waddr").value;
  openConfirm("Withdraw " + amount + " SOL", [["To", short(to || "…")], ["Amount", amount + " SOL"]],
    "Withdraw", to, () => j("/api/withdraw", {amount, to}).then(() => { $("werr").textContent = "sent"; refresh(); }));
};

$("fund").onclick = async () => {
  try { const f = await j("/api/fund", {}); window.open(f.link, "_blank"); }
  catch (e) { $("err").textContent = e.message; }
};

const savedSlip = localStorage.getItem("slip");
if (savedSlip) $("slip").value = savedSlip;
$("slip").onchange = () => localStorage.setItem("slip", $("slip").value);

refresh();
setInterval(refresh, 15000);
</script></body></html>`;
