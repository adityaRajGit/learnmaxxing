import type { Captcha } from "./captcha";

// Cloudflare's script, without Cloudflare: the test decides when it loads and what the visitor's check says.
type Options = { sitekey: string; callback: (t: string) => void; "error-callback": () => boolean; "expired-callback": () => void };
const widgets = new Map<string, Options>();
const turnstile = { render: vi.fn((_box: HTMLElement, options: Options) => { const id = `w${widgets.size}`; widgets.set(id, options); return id; }), reset: vi.fn(), remove: vi.fn() };
const scripts = () => [...document.head.querySelectorAll("script")];
const tick = () => new Promise((r) => setTimeout(r));
const send = vi.fn(async (token?: string) => token);

let captcha: Captcha;
let message: string;
beforeEach(async () => {
  vi.resetModules();
  vi.clearAllMocks();
  widgets.clear();
  document.head.innerHTML = "";
  vi.stubGlobal("turnstile", turnstile);
  vi.stubEnv("NEXT_PUBLIC_TURNSTILE_SITE_KEY", "site-key");
  const lib = await import("./captcha");
  captcha = new lib.Captcha();
  message = new lib.CaptchaError().message;
});
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });
async function shown() {
  void captcha.show(document.createElement("div"));
  scripts()[0].onload!(new Event("load"));
  await tick();
  return widgets.get("w0")!;
}

test("without a site key nothing is loaded and the form is sent at once", async () => {
  vi.stubEnv("NEXT_PUBLIC_TURNSTILE_SITE_KEY", "");
  expect(await captcha.run(send)).toBeUndefined();
  expect(send).toHaveBeenCalledWith();
  expect(scripts()).toHaveLength(0);
});
test("a form sent before the check is done waits for it, and each token is used once", async () => {
  const first = captcha.run(send);
  const widget = await shown();
  expect(widget.sitekey).toBe("site-key");
  await tick();
  expect(send).not.toHaveBeenCalled();
  widget.callback("token 1");
  expect(await first).toBe("token 1");
  expect(turnstile.reset).toHaveBeenCalledTimes(1);
  const second = captcha.run(send);
  widget.callback("token 2");
  expect(await second).toBe("token 2");
});
test("a token from before is used, unless it expired", async () => {
  const widget = await shown();
  widget.callback("old");
  widget["expired-callback"]();
  widget.callback("new");
  expect(await captcha.run(send)).toBe("new");
});
test("when the form fails, its error comes through and the next try gets a new token", async () => {
  const widget = await shown();
  widget.callback("token");
  await expect(captcha.run(async () => { throw new Error("offline"); })).rejects.toThrow("offline");
  expect(turnstile.reset).toHaveBeenCalledTimes(1);
});
test("a blocked script gives a message, and the next try loads it again", async () => {
  void captcha.show(document.createElement("div"));
  const first = captcha.run(send);
  scripts()[0].onerror!("blocked");
  await expect(first).rejects.toThrow(message);
  const second = captcha.run(send);
  expect(scripts()).toHaveLength(1);
  scripts()[0].onload!(new Event("load"));
  await tick();
  widgets.get("w0")!.callback("token");
  expect(await second).toBe("token");
});
test("a failed check gives the same message, and the next try starts it again", async () => {
  const widget = await shown();
  const first = captcha.run(send);
  widget["error-callback"]();
  await expect(first).rejects.toThrow(message);
  const second = captcha.run(send);
  expect(turnstile.reset).toHaveBeenCalledWith("w0");
  widget.callback("token");
  expect(await second).toBe("token");
});
test("showing it twice, as React does in development, makes one widget", async () => {
  const box = document.createElement("div");
  void captcha.show(box);
  captcha.hide();
  void captcha.show(box);
  scripts()[0].onload!(new Event("load"));
  await tick();
  expect(turnstile.render).toHaveBeenCalledTimes(1);
  captcha.hide();
  expect(turnstile.remove).toHaveBeenCalledWith("w0");
});
