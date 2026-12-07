"use client";

import { useState, type FormEvent } from "react";
import s from "./landing.module.css";

export default function EarlyAccessForm() {
  const [message, setMessage] = useState("");

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    // TODO: send the address to a waitlist backend. Until then nothing is stored.
    setMessage("Thanks, you’re on the list. We’ll be in touch before testnet launch.");
    e.currentTarget.reset();
  }

  return (
    <form className={s.form} onSubmit={onSubmit}>
      <label className={s.sr} htmlFor="email">
        Email address
      </label>
      <input id="email" name="email" type="email" placeholder="Enter your email" required autoComplete="email" />
      <button type="submit">Get early access</button>
      <p className={s.ok} role="status" aria-live="polite">
        {message}
      </p>
    </form>
  );
}
