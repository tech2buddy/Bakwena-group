import type { Metadata } from "next";
import { Suspense } from "react";
import { PROGRAMME } from "@/lib/config";
import { LoginForm } from "./LoginForm";
import "../admin.css";

export const metadata: Metadata = {
  title: "Admin sign in",
  robots: { index: false, follow: false },
};

export default function LoginPage() {
  return (
    <main id="main" className="a-login">
      <div className="a-login-glow" aria-hidden="true" />
      <div className="a-login-grid" aria-hidden="true" />
      <section className="a-login-card">
        <div className="a-login-brand">
          <img src="/brand/geyfsp-icon.svg" alt="" width={40} height={40} />
          <div>
            <b>GEYFSP <span>{PROGRAMME.year}</span></b>
            <small>Admin console</small>
          </div>
        </div>
        <h1>Sign in</h1>
        <p className="a-login-sub">Review applications for the {PROGRAMME.name}.</p>
        <Suspense fallback={<div className="a-login-form skel" />}>
          <LoginForm />
        </Suspense>
        <p className="a-login-foot">
          For the programme team only. Sign-ins and every change are recorded. Need access? Contact{" "}
          <a href={`mailto:${PROGRAMME.contactEmail}`}>{PROGRAMME.contactEmail}</a>.
        </p>
      </section>
      <p className="a-login-legal">Bakwena Poultry and Livestock Farming × Ekurhuleni Youth Farmers Association</p>
    </main>
  );
}
