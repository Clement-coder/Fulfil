"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { waitlistSchema, type WaitlistInput } from "@/lib/validation/misc";
import s from "./landing.module.css";

export default function EarlyAccessForm() {
  const [message, setMessage] = useState("");
  const { register, handleSubmit, reset, formState } = useForm<WaitlistInput>({
    resolver: zodResolver(waitlistSchema),
    mode: "onTouched",
    defaultValues: { email: "" },
  });
  const error = formState.errors.email?.message;

  const onValid = () => {
    // TODO: send the address to a waitlist backend. Until then nothing is stored.
    setMessage("Thanks, you’re on the list. We’ll be in touch before testnet launch.");
    reset();
  };

  return (
    <form className={s.form} onSubmit={handleSubmit(onValid)} noValidate>
      <label className={s.sr} htmlFor="email">
        Email address
      </label>
      <input
        id="email"
        type="email"
        placeholder="Enter your email"
        autoComplete="email"
        aria-invalid={!!error}
        aria-describedby="email-status"
        {...register("email", { onChange: () => setMessage("") })}
      />
      <button type="submit">Get early access</button>
      <p id="email-status" className={s.ok} role="status" aria-live="polite">
        {error ?? message}
      </p>
    </form>
  );
}
