"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { checkCredentials, getAdmin } from "@/lib/admin/auth";
import { isDemo, isPreviewOnly } from "@/lib/store";
import { addNote, setDocumentCheck, setStatus } from "@/lib/admin/data";
import { isStatus } from "@/lib/admin/model";
import { SESSION_COOKIE, SESSION_HOURS, sealSession } from "@/lib/admin/session";

export type LoginState = { error?: string; email?: string };

/* Slows down password guessing on this server instance. Supabase Auth also rate-limits sign-ins. */
const failures = new Map<string, { count: number; until: number }>();
const LIMIT = 5;
const WINDOW_MS = 15 * 60_000;

export async function login(_prev: LoginState, form: FormData): Promise<LoginState> {
  const email = String(form.get("email") ?? "").trim().toLowerCase().slice(0, 200);
  const password = String(form.get("password") ?? "").slice(0, 200);
  const next = String(form.get("next") ?? "");
  if (!email || !password) return { error: "Enter your email address and password.", email };

  const f = failures.get(email);
  if (f && f.count >= LIMIT && f.until > Date.now()) {
    return { error: "Too many attempts. Please wait 15 minutes and try again.", email };
  }

  if (isPreviewOnly() && !isDemo()) return { error: "This is a preview of the site. Admin sign-in opens when the site goes live.", email };

  let admin = null;
  try {
    admin = await checkCredentials(email, password);
  } catch (e) {
    console.error("[admin login]", e);
    return { error: "Sign-in is unavailable right now. Please try again shortly.", email };
  }

  if (!admin) {
    const cur = f && f.until > Date.now() ? f : { count: 0, until: 0 };
    failures.set(email, { count: cur.count + 1, until: Date.now() + WINDOW_MS });
    await new Promise((r) => setTimeout(r, 500));
    return { error: "That email and password don’t match an admin account.", email };
  }
  failures.delete(email);

  (await cookies()).set(SESSION_COOKIE, await sealSession(admin.email, admin.name), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/geyfsp/admin",
    maxAge: SESSION_HOURS * 3600,
  });
  redirect(next.startsWith("/geyfsp/admin") && !next.startsWith("//") && !next.includes("\\") ? next : "/geyfsp/admin");
}

export async function logout() {
  (await cookies()).delete({ name: SESSION_COOKIE, path: "/geyfsp/admin" });
  redirect("/geyfsp/admin/login");
}

export type ActionResult = { ok: true } | { ok: false; error: string };

const REF = /^GEYFSP-\d{4}-[A-Z0-9]{5,8}$/;

async function guard(reference: string): Promise<{ email: string; name: string } | ActionResult> {
  const admin = await getAdmin();
  if (!admin) return { ok: false, error: "Your session has ended. Please sign in again." };
  if (!REF.test(reference)) return { ok: false, error: "Unknown application." };
  return admin;
}

function done(reference: string, saved: boolean): ActionResult {
  if (!saved) return { ok: false, error: "This application could not be found." };
  revalidatePath("/geyfsp/admin", "layout");
  revalidatePath(`/geyfsp/admin/applications/${reference}`);
  return { ok: true };
}

export async function changeStatus(reference: string, status: string, note: string): Promise<ActionResult> {
  const admin = await guard(reference);
  if ("ok" in admin) return admin;
  if (!isStatus(status)) return { ok: false, error: "Choose a valid status." };
  try {
    return done(reference, await setStatus(reference, status, admin.name, note.trim().slice(0, 1000)));
  } catch (e) {
    console.error("[admin status]", e);
    return { ok: false, error: "The status could not be saved. Please try again." };
  }
}

export async function postNote(reference: string, text: string): Promise<ActionResult> {
  const admin = await guard(reference);
  if ("ok" in admin) return admin;
  const body = text.trim().slice(0, 2000);
  if (!body) return { ok: false, error: "Write a note first." };
  try {
    return done(reference, await addNote(reference, body, admin.name));
  } catch (e) {
    console.error("[admin note]", e);
    return { ok: false, error: "The note could not be saved. Please try again." };
  }
}

export async function checkDocument(reference: string, uploadId: string, verified: boolean | null): Promise<ActionResult> {
  const admin = await guard(reference);
  if ("ok" in admin) return admin;
  if (verified !== null && typeof verified !== "boolean") return { ok: false, error: "Invalid choice." };
  try {
    return done(reference, await setDocumentCheck(reference, uploadId, verified, admin.name));
  } catch (e) {
    console.error("[admin document]", e);
    return { ok: false, error: "The check could not be saved. Please try again." };
  }
}
