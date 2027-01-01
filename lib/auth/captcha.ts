// Cloudflare Turnstile, which Supabase checks before it sends a sign-in email or makes a guest (docs/specs/features/34-captcha.md).
// Off without a site key, for example in local development and tests.

export const captchaSiteKey = () => process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || null;

export class CaptchaError extends Error {
  message = "Couldn't check that you're not a bot. Turn off your ad blocker for this site, or try another browser.";
}

type Turnstile = {
  render(box: HTMLElement, options: Record<string, unknown>): string;
  reset(id: string): void;
  remove(id: string): void;
};
const turnstile = () => (window as unknown as { turnstile: Turnstile }).turnstile;

let loading: Promise<void> | null = null;
function load(): Promise<void> {
  return (loading ??= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    script.onload = () => resolve();
    script.onerror = () => { loading = null; script.remove(); reject(new CaptchaError()); };
    document.head.append(script);
  }));
}

/** One form's check. It starts as soon as its box is on the page, so a token is usually ready before the form is sent. */
export class Captcha {
  #box: HTMLElement | null = null;
  #widget: string | null = null;
  #token: string | null = null;
  #failed = false;
  #waiting: { resolve: (token: string) => void; reject: (e: CaptchaError) => void } | null = null;

  async show(box: HTMLElement): Promise<void> {
    this.#box = box;
    try {
      await load();
      if (this.#box !== box || this.#widget) return; // the box is gone, or another call was first
      this.#widget = turnstile().render(box, {
        sitekey: captchaSiteKey(),
        theme: "light",
        appearance: "interaction-only", // most people never see it
        size: box.clientWidth < 300 ? "compact" : "flexible",
        callback: (token: string) => { this.#failed = false; this.#token = token; this.#waiting?.resolve(token); },
        "expired-callback": () => { this.#token = null; }, // Turnstile then gets a new one by itself
        "error-callback": () => { this.#fail(); return true; },
      });
    } catch {
      this.#fail();
    }
  }

  hide(): void {
    if (this.#widget) turnstile().remove(this.#widget);
    this.#box = this.#widget = this.#token = null;
  }

  #fail(): void {
    this.#failed = true;
    this.#waiting?.reject(new CaptchaError());
  }

  /** Calls `send` with a token once there is one, or with nothing when the check is off. Throws a CaptchaError if it can't get one. */
  async run<T>(send: (captchaToken?: string) => Promise<T>): Promise<T> {
    if (!captchaSiteKey()) return send();
    const token = this.#token ?? await new Promise<string>((resolve, reject) => {
      this.#waiting = { resolve, reject };
      if (!this.#widget && this.#box) void this.show(this.#box);
      else if (this.#widget && this.#failed) turnstile().reset(this.#widget);
    });
    try {
      return await send(token);
    } finally {
      this.#waiting = this.#token = null;
      if (this.#widget) turnstile().reset(this.#widget); // a token works once, so get the next one
    }
  }
}
