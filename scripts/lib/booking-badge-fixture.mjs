import assert from "node:assert/strict";

// Geometry-only provider overlay for disposable pages. It never loads Netlify,
// touches a challenge, or runs on a hosted application.
export async function installBookingBadge(page) {
  const url = new URL(page.url());
  assert.ok(
    page.url() === "about:blank" ||
      ["127.0.0.1", "localhost"].includes(url.hostname),
    "Badge fixtures are restricted to disposable local pages",
  );
  await page.evaluate(() => {
    const badge = document.createElement("iframe");
    badge.id = "nl-badge-frame";
    badge.title = "Badge visual de prueba";
    badge.srcdoc =
      '<!doctype html><style>body{margin:0}button{width:100%;height:64px;background:#172034;color:white;border:0}</style><button type="button">Badge visual de prueba</button>';
    Object.assign(badge.style, {
      position: "fixed",
      right: "16px",
      bottom: "16px",
      width: "200px",
      height: "64px",
      border: "0",
      zIndex: "2147483647",
    });
    document.body.append(badge);
  });
}

export async function buttonCenterIsReachable(button) {
  return button.evaluate((element) => {
    const rect = element.getBoundingClientRect();
    const x = rect.x + rect.width / 2;
    const y = rect.y + rect.height / 2;
    const hit = document.elementFromPoint(x, y);
    return {
      reachable: hit === element || element.contains(hit),
      centerY: y,
      hitId: hit?.id ?? null,
      viewportWidth: innerWidth,
      viewportHeight: innerHeight,
    };
  });
}
