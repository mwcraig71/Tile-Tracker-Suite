// The public page a printed QR label opens (/scan/<token>). The React app needs a
// signed-in member, so whoever scans gets this small page instead: it shows the
// item and reports the phone's GPS position, like ../artifacts/.../ScanPage.tsx.
export const SCAN_PAGE = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>FieldTrack scan</title>
<style>
  :root { color-scheme: dark; --bg:#0b0f14; --card:#121821; --line:#243042; --muted:#8a96a8; --fg:#e6edf5; --primary:#f59e0b; --ok:#22c55e; --bad:#ef4444; }
  * { box-sizing: border-box; }
  body { margin:0; min-height:100vh; display:flex; align-items:center; justify-content:center; padding:16px;
         background:var(--bg); color:var(--fg); font:14px/1.5 ui-monospace, "JetBrains Mono", Menlo, monospace; }
  main { max-width:380px; width:100%; display:grid; gap:18px; }
  header { display:flex; gap:12px; align-items:center; border-bottom:1px solid var(--line); padding-bottom:14px; }
  .badge { width:40px; height:40px; border:1px solid var(--primary); display:grid; place-items:center; color:var(--primary); font-weight:700; }
  .small { font-size:12px; color:var(--muted); text-transform:uppercase; letter-spacing:.12em; }
  h1 { margin:0; font-size:22px; text-transform:uppercase; letter-spacing:.04em; }
  .meta { display:flex; gap:14px; flex-wrap:wrap; color:var(--muted); font-size:12px; }
  .desc { border-left:2px solid var(--primary); padding-left:10px; color:var(--muted); }
  .box { border:1px solid var(--line); background:var(--card); padding:14px; display:grid; gap:8px; }
  .ok { color:var(--ok); font-weight:600; } .bad { color:var(--bad); } .warn { color:var(--primary); }
  button { font:inherit; background:transparent; color:var(--fg); border:1px solid var(--line); padding:8px; text-transform:uppercase; letter-spacing:.1em; font-size:12px; cursor:pointer; }
  [hidden] { display:none !important; }
</style>
</head>
<body>
<main>
  <header><div class="badge">QR</div><div><div class="small">FieldTrack</div><div class="warn" style="font-size:12px">QR scan event</div></div></header>
  <div id="loading" class="small">Loading equipment data…</div>
  <div id="invalid" hidden>
    <h1>QR code invalid</h1>
    <p class="desc">This QR code is not linked to any equipment, or the item has been removed from the system.</p>
  </div>
  <section id="item" hidden style="display:grid; gap:10px">
    <h1 id="label"></h1>
    <div class="meta"><span id="category"></span><span id="serial"></span></div>
    <p id="description" class="desc" hidden></p>
  </section>
  <div id="status" class="box" hidden></div>
  <div id="previous" class="box" hidden></div>
</main>
<script>
(function () {
  var token = decodeURIComponent(location.pathname.split("/").filter(Boolean)[1] || "");
  var api = "/api/scan/" + encodeURIComponent(token);
  var $ = function (id) { return document.getElementById(id); };
  function show(id, on) { $(id).hidden = !on; }
  function status(html) { $("status").innerHTML = html; show("status", true); }
  function esc(s) { var d = document.createElement("div"); d.textContent = s == null ? "" : String(s); return d.innerHTML; }

  function record() {
    if (!navigator.geolocation) {
      status('<div class="warn">GPS not available on this device.</div><div class="small" style="text-transform:none">Item identified but location could not be recorded.</div>');
      return;
    }
    status("Requesting GPS location…");
    navigator.geolocation.getCurrentPosition(function (pos) {
      status("Updating location…");
      fetch(api, { method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ latitude: pos.coords.latitude, longitude: pos.coords.longitude, accuracy: pos.coords.accuracy }) })
        .then(function (r) { if (!r.ok) throw new Error(); return r.json(); })
        .then(function (scan) {
          show("previous", false);
          status('<div class="ok">✓ Location updated</div><div>' + (scan.city ? "Last seen in <strong>" + esc(scan.city) + "</strong>" : "GPS location recorded") +
                 '</div><div class="small" style="text-transform:none">' + esc(new Date().toLocaleString()) + "</div>");
        })
        .catch(function () { fail("Failed to save location. Please try again."); });
    }, function (err) {
      fail(err.code === err.PERMISSION_DENIED
        ? "Location permission was denied. Please allow location access and try again."
        : "Could not get your location. Make sure GPS is enabled.");
    }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 });
  }
  function fail(msg) {
    status('<div class="bad">' + esc(msg) + '</div><button id="retry">Retry with GPS</button>');
    $("retry").onclick = record;
  }

  fetch(api).then(function (r) { if (!r.ok) throw new Error(); return r.json(); }).then(function (info) {
    show("loading", false);
    $("label").textContent = info.label;
    $("category").textContent = info.category;
    if (info.serialNumber) $("serial").textContent = "SN: " + info.serialNumber;
    if (info.description) { $("description").textContent = info.description; show("description", true); }
    show("item", true);
    if (info.lastQrScan) {
      $("previous").innerHTML = '<div class="small">Previous QR scan</div><div>' + esc(info.lastQrScan.city || "Unknown location") +
        '</div><div class="small" style="text-transform:none">' + esc(new Date(info.lastQrScan.scannedAt).toLocaleString()) +
        '</div><div class="small" style="text-transform:none">Total scans: ' + esc(info.totalScans) + "</div>";
      show("previous", true);
    }
    record();
  }).catch(function () { show("loading", false); show("invalid", true); });
})();
</script>
</body>
</html>`;
