"use client";

import { useActionState, useState } from "react";
import { useSearchParams } from "next/navigation";
import { login, type LoginState } from "../actions";

export function LoginForm() {
  const next = useSearchParams().get("next") ?? "";
  const [state, action, pending] = useActionState<LoginState, FormData>(login, {});
  const [show, setShow] = useState(false);
  return (
    <form action={action} className="a-login-form" method="post">
      <input type="hidden" name="next" value={next} />
      <label className="a-field">
        <span>Email address</span>
        <input name="email" type="email" autoComplete="username" required defaultValue={state.email} autoFocus spellCheck={false} />
      </label>
      <label className="a-field">
        <span>Password</span>
        <span className="a-pass">
          <input name="password" type={show ? "text" : "password"} autoComplete="current-password" required />
          <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? "Hide password" : "Show password"}>
            {show ? "Hide" : "Show"}
          </button>
        </span>
      </label>
      {state.error && (
        <p className="a-form-error" role="alert">
          {state.error}
        </p>
      )}
      <button type="submit" className="a-btn primary wide" disabled={pending}>
        {pending ? <span className="a-spin" aria-hidden="true" /> : null}
        {pending ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
