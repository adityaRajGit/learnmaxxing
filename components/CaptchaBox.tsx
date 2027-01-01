"use client";

import { useEffect, useRef } from "react";
import { captchaSiteKey, type Captcha } from "@/lib/auth/captcha";

/** Where the check appears if Cloudflare wants the visitor to do something. */
export function CaptchaBox({ captcha }: { captcha: Captcha }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!box.current) return;
    void captcha.show(box.current);
    return () => captcha.hide();
  }, [captcha]);
  return captchaSiteKey() && <div ref={box} />;
}
