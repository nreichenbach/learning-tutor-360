import { createClient } from "@supabase/supabase-js";
import type { Session } from "@supabase/supabase-js";
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Button } from "./components/ui/button";
import { modes } from "./pedagogy";
import { authConfig } from "./auth-settings";
import { readInviteToken, readRiseContext, routeWithinBase, selectAuthorizedId } from "./rise-context";
import type { RiseContext } from "./rise-context";

const client = "api" in authConfig ? createClient(authConfig.api, authConfig.publicKey, {
  auth: { storage: window.sessionStorage, detectSessionInUrl: false },
}) : null;

const errors: Record<string, string> = {
  contexte_interdit: "Ce cours ou cette conversation est indisponible pour votre compte.",
  requete_en_cours: "La réponse est en cours. Réessayez avec le bouton Envoyer.",
  quota_atteint: "Limite temporaire atteinte. Réessayez dans une minute.",
  session_invalide: "Votre session a expiré. Reconnectez-vous.",
};

const base = import.meta.env.BASE_URL;
const invitationPath = base + "invitation/";
export function AuthApp() {
  const [route] = useState(() => routeWithinBase(window.location.pathname, base));
  const isInvitation = route === "/invitation";
  const [launch] = useState(() => readRiseContext(route, window.location.search));
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [invite, setInvite] = useState(() => readInviteToken(route, window.location.search));
  const [setPassword, setSetPassword] = useState(() => isInvitation);
  const mustSetPassword = Boolean(session && setPassword);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!client) return;
    if (isInvitation && window.location.search) {
      window.history.replaceState(null, "", invitationPath);
    }
    const { data } = client.auth.onAuthStateChange((_event, current) => {
      setSession(current);
      setReady(true);
    });
    return () => data.subscription.unsubscribe();
  }, [isInvitation]);

  async function authenticate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!client || busy) return;
    const form = new FormData(event.currentTarget);
    const password = String(form.get("password") ?? "");
    setBusy(true);
    setError("");
    try {
      if (invite) {
        const result = await client.auth.verifyOtp({ token_hash: invite, type: "invite" });
        if (result.error) throw new Error("Cette invitation est invalide ou a déjà été utilisée.");
        setSetPassword(true);
        window.history.replaceState(null, "", invitationPath);
        setInvite(null);
      } else if (mustSetPassword) {
        const result = await client.auth.updateUser({ password });
        if (result.error) throw new Error("Le mot de passe n’a pas pu être enregistré.");
        setSetPassword(false);
        window.history.replaceState(null, "", base);
      } else {
        const { error: authError } = await client.auth.signInWithPassword({
          email: String(form.get("email") ?? "").trim(), password,
        });
        if (authError) throw new Error("Connexion refusée. Vérifiez les identifiants du compte invité.");
        setSetPassword(false);
        if (isInvitation) window.history.replaceState(null, "", base);
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Connexion indisponible.");
    } finally {
      setBusy(false);
    }
  }

  return <>
    <a href="#contenu" className="skip">Aller au contenu principal</a>
    <header className="topbar"><div className="shell topbar-inner">
      <strong className="brand">Learning Tutor 360</strong>
      <div className="header-controls">
        {authConfig.kind === "local" && <span className="simulation">Mode simulation</span>}
        {session && <Button variant="outline" onClick={() => {
          void client?.auth.signOut({ scope: "local" }).then(({ error: logoutError }) => {
            if (logoutError) setError("La fermeture de session a échoué.");
            else { setError(""); setSetPassword(false); }
          });
        }}>Se déconnecter</Button>}
      </div>
    </div></header>
    <main className="shell main" id="contenu" tabIndex={-1}>
      {!ready ? <p role="status">Vérification de la session…</p> : session && !invite && !mustSetPassword
        ? <LocalChat key={session.user.id} session={session} launch={launch} />
        : <section className="panel simple-panel">
          <h1>{invite ? "Accepter l’invitation" : mustSetPassword ? "Choisir un mot de passe" : "Se connecter"}</h1>
          {!invite && !mustSetPassword && launch.kind === "linked" &&
            <p className="intro-copy">Connectez-vous pour ouvrir l’étape depuis Rise 360.</p>}
          <form key={invite ? "invite" : mustSetPassword ? "password" : "login"} className="mt-4 grid max-w-sm gap-3"
            onSubmit={(event) => { void authenticate(event); }}>
            {!invite && !mustSetPassword && <label className="field-label">Courriel
              <input className="select mt-1 block w-full" name="email" type="email" autoComplete="username" required />
            </label>}
            {!invite && <label className="field-label">Mot de passe
              <input className="select mt-1 block w-full" name="password" type="password"
                minLength={mustSetPassword ? 8 : undefined} autoComplete={mustSetPassword ? "new-password" : "current-password"} required />
            </label>}
            <Button type="submit" disabled={busy}>{invite ? "Accepter" : mustSetPassword ? "Enregistrer" : "Se connecter"}</Button>
          </form>
        </section>}
      {error && <p className="mt-3" role="alert">{error}</p>}
    </main>
  </>;
}

type Course = { id: string; title: string };
type Turn = { message: string; answer: string; lines: string[]; sources: { id: string; title: string; location: string }[] };
type ChatRequest = { request_id: string; message: string; course_id: string; module_id: string; mode: string; conversation_id?: string };

function LocalChat({ session, launch }: { session: Session; launch: RiseContext }) {
  const [courses, setCourses] = useState<Course[] | null>(null);
  const [error, setError] = useState("");
  const [course, setCourse] = useState("");
  const linkedCourse = launch.kind === "linked" ? launch.courseId : undefined;

  useEffect(() => {
    if (!client || launch.kind === "invalid") return;
    const controller = new AbortController();
    const enrolled = client.from("enrollments").select("course:courses!inner(id,title)")
      .eq("role", "learner").eq("active", true).order("course_id")
      .setHeader("Authorization", `Bearer ${session.access_token}`);
    const eligible = authConfig.kind === "pilot" ? enrolled.eq("course_id", authConfig.course) : enrolled;
    void eligible
      .returns<{ course: Course }[]>().abortSignal(controller.signal).then(({ data, error }) => {
      if (controller.signal.aborted) return;
      setError(error ? "Impossible de lire les cours autorisés." : "");
      const available = data?.map(({ course }) => course) ?? [];
      setCourses(available);
      setCourse(selectAuthorizedId(available, linkedCourse));
    });
    return () => controller.abort();
  }, [launch.kind, linkedCourse, session.access_token]);

  return <section className="panel simple-panel">
    <h1>Mon tuteur pédagogique</h1>
    {launch.kind === "invalid" ? <Unavailable>Le lien Rise 360 est incomplet ou invalide.</Unavailable> : <>
      {error && <p role="alert">{error}</p>}
      {!courses && <p role="status">Chargement des cours…</p>}
      {courses && !course && !error && (linkedCourse
        ? <Unavailable>Ce cours n’est pas accessible avec ce compte.</Unavailable>
        : <p>Aucun cours autorisé pour ce compte.</p>)}
      {course && <label className="field-label mt-4 max-w-sm">Cours
        <select className="select mt-1 block w-full" value={course} onChange={(event) => setCourse(event.target.value)}>
          {courses?.map(({ id, title }) => <option key={id} value={id}>{title}</option>)}
        </select>
      </label>}
      {course && <CourseChat key={course} session={session} course={course}
        linkedModule={launch.kind === "linked" && course === launch.courseId ? launch.moduleId : undefined} />}
    </>}
  </section>;
}

function Unavailable({ children }: { children: string }) {
  return <div className="mt-4">
    <p role="alert">{children}</p>
    <a href={base} className="mt-2 inline-block font-semibold text-primary underline">Accéder à mes cours</a>
  </div>;
}

function CourseChat({ session, course, linkedModule }: { session: Session; course: string; linkedModule?: string }) {
  const [modules, setModules] = useState<Course[] | null>(null);
  const [module, setModule] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    if (!client) return;
    const controller = new AbortController();
    void client.from("modules").select("id,title").eq("course_id", course)
      .order("position").setHeader("Authorization", `Bearer ${session.access_token}`)
      .abortSignal(controller.signal).then(({ data, error }) => {
      if (controller.signal.aborted) return;
      setError(error ? "Impossible de lire les modules autorisés." : "");
      setModules(data ?? []);
      setModule(selectAuthorizedId(data ?? [], linkedModule));
    });
    return () => controller.abort();
  }, [course, linkedModule, session.access_token]);

  if (error) return <p className="mt-4" role="alert">{error}</p>;
  if (!modules) return <p className="mt-4" role="status">Chargement des modules…</p>;
  if (!modules.length && !linkedModule) return <p className="mt-4">Aucun module disponible.</p>;
  return <>
    {!module && linkedModule && <Unavailable>Ce module n’est pas disponible pour ce cours.</Unavailable>}
    {modules.length > 0 && <label className="field-label mt-4 max-w-sm">Étape du parcours
      <select className="select mt-1 block w-full" value={module} onChange={(event) => setModule(event.target.value)}>
        <option value="" disabled>Choisir une étape</option>
        {modules.map(({ id, title }) => <option value={id} key={id}>{id} · {title}</option>)}
      </select>
    </label>}
    {module && <Conversation key={module} session={session} course={course} module={module} />}
  </>;
}

function Conversation({ session, course, module }: { session: Session; course: string; module: string }) {
  const [message, setMessage] = useState("");
  const [turns, setTurns] = useState<Turn[]>([]);
  const [mode, setMode] = useState("F01");
  const [thread, setThread] = useState<string>();
  const [retry, setRetry] = useState<ChatRequest>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function send(event: FormEvent) {
    event.preventDefault();
    if (busy || !message.trim() || !("api" in authConfig)) return;
    const request = retry ?? { request_id: crypto.randomUUID(), message: message.trim(),
      course_id: course, module_id: module, mode, ...(thread ? { conversation_id: thread } : {}) };
    setBusy(true);
    setRetry(request);
    setError("");
    try {
      const response = await fetch(authConfig.api + "/functions/v1/tutor-chat", {
        method: "POST", headers: { apikey: authConfig.publicKey, Authorization: `Bearer ${session.access_token}`, "Content-Type": "application/json" },
        body: JSON.stringify(request), redirect: "error", signal: AbortSignal.timeout(16000),
      });
      const result = await response.json();
      if (!response.ok) {
        if (response.status < 500 && result.code !== "requete_en_cours" && response.status !== 429) setRetry(undefined);
        setError(errors[result.code] ?? "Le tuteur est momentanément indisponible.");
        return;
      }
      setThread(result.conversation_id);
      setTurns((old) => [...old, { message: request.message, answer: result.reply.reponse, lines: result.reply.lines ?? [], sources: result.reply.sources ?? [] }]);
      setMessage("");
      setRetry(undefined);
    } catch {
      setError("Le tuteur est momentanément indisponible. Vous pouvez réessayer.");
    } finally {
      setBusy(false);
    }
  }
  return <>
    <label className="field-label mt-4 max-w-sm">Mode pédagogique
      <select className="select mt-1 block w-full" value={mode} disabled={busy} onChange={(event) => {
        setMode(event.target.value); setThread(undefined); setTurns([]); setRetry(undefined); setError("");
      }}>
        {Object.entries(modes).map(([id, mode]) => <option key={id} value={id}>{mode.label}</option>)}
      </select>
    </label>
    <div className="transcript mt-3 min-h-24 rounded-xl bg-[#f5f8f9]" role="log" aria-label="Conversation">
      {turns.map((turn, index) => <article key={index} className="turn">
        <p className="user-message">{turn.message}</p>
        <div className="tutor-message">
          <p>{turn.answer}</p>
          {turn.lines.length > 0 && <ul>{turn.lines.map((line, position) => <li key={position}>{line}</li>)}</ul>}
          {turn.sources.length > 0 && <details><summary>Sources ({turn.sources.length})</summary>
            <ul>{turn.sources.map((source) => <li key={source.id}>{source.id} · {source.title} · {source.location}</li>)}</ul>
          </details>}
        </div>
      </article>)}
    </div>
    <form className="composer px-0 sm:px-0" onSubmit={(event) => { void send(event); }}>
      <label htmlFor="local-message">Votre message</label>
      <textarea id="local-message" maxLength={500} value={message} disabled={busy}
        onChange={(event) => { setMessage(event.target.value); setRetry(undefined); }} />
      <Button className="mt-2" type="submit" disabled={busy || !message.trim()}>{busy ? "Envoi…" : "Envoyer"}</Button>
      {error && <p className="mt-2" role="alert">{error}</p>}
    </form>
  </>;
}
