import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import {
  ArrowUpRight, BookOpen, Brain, ClipboardCheck, FlaskConical, GraduationCap,
  Layers3, Lightbulb, LogOut, MessageCircle, Send, ShieldCheck, Target, TrendingUp,
} from "lucide-react";
import { Button } from "./components/ui/button";
import type { Mode, ModuleId, ToolContext } from "./contracts";
import { fixtureContext, modules, profiles, registry } from "./fixtures";
import { modes, strategies } from "./pedagogy";
import { readProgress, respond } from "./tutor";
import type { Reply } from "./tutor";
import { isModule } from "./tools";
import { readRiseContext } from "./rise-context";

type Profile = keyof typeof profiles;
const profileLabels: Record<Profile, string> = {
  "exemple-a": "Participant", formateur: "Formateur", administrateur: "Administrateur",
};
const modeIcons = { F01: Lightbulb, F02: Brain, F03: Target, F04: ClipboardCheck, F05: Layers3, F06: TrendingUp };
const modeIds = Object.keys(modes) as Mode[];
type Turn = { message: string; reply: Reply };
type Draft = { turns: Turn[]; message: string };

function suggestedModule(): ModuleId {
  const context = readRiseContext(window.location.pathname, window.location.search);
  return context.kind === "linked" && context.courseId === "IFAGE-FDF-N1" ? context.moduleId : "M2";
}

export function App() {
  const [profile, setProfile] = useState<Profile | null>("exemple-a");
  return <>
    <a href="#contenu" className="skip">Aller au contenu principal</a>
    <header className="topbar">
      <div className="shell topbar-inner">
        <div className="brand"><span className="brand-icon"><GraduationCap size={24} aria-hidden="true" /></span>
          <span>Learning Tutor <strong>360</strong></span></div>
        <div className="header-controls">
          <span className="simulation"><FlaskConical size={15} aria-hidden="true" /> Mode simulation</span>
          {profile && <>
            <label className="sr-only" htmlFor="profile">Profil de simulation</label>
            <select id="profile" className="select" value={profile}
              onChange={(event) => {
                const value = event.target.value;
                if (Object.hasOwn(profiles, value)) setProfile(value as Profile);
              }}>
              {Object.entries(profileLabels).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
            </select>
            <Button variant="ghost" className="px-3" onClick={() => setProfile(null)} aria-label="Fermer la session de simulation" title="Fermer la session"><LogOut size={18} aria-hidden="true" /></Button>
          </>}
        </div>
      </div>
    </header>
    <main className="shell main" id="contenu" tabIndex={-1}>
      {profile === "exemple-a" && <Participant context={fixtureContext(profile)} />}
      {profile === "formateur" && <Trainer />}
      {profile === "administrateur" && <Admin />}
      {!profile && <section className="panel simple-panel">
        <h1>Ouvrir une session de démonstration</h1>
        <p>Choisissez un profil fictif pour explorer son espace.</p>
        <div className="button-row">{Object.entries(profileLabels).map(([value, label]) =>
          <Button key={value} onClick={() => setProfile(value as Profile)}>{label}</Button>)}</div>
      </section>}
    </main>
    <footer className="shell footer">Learning Tutor 360 <span>LT360-08A · Démonstration locale</span></footer>
  </>;
}

function Participant({ context }: { context: ToolContext }) {
  const [module, setModule] = useState(suggestedModule);
  const [mode, setMode] = useState<Mode>("F01");
  const [view, setView] = useState<"tutor" | "progress">("tutor");
  const [sessions, setSessions] = useState<Record<string, Draft>>({});
  const [pendingKey, setPendingKey] = useState<string | null>(null);
  const [error, setError] = useState("");
  const input = useRef<HTMLTextAreaElement>(null);
  const transcript = useRef<HTMLDivElement>(null);
  const key = `${module}/${mode}`;
  const session = sessions[key] ?? { turns: [], message: "" };
  const selectedModule = modules.find(({ id }) => id === module);
  const Icon = modeIcons[mode];
  const turnCount = session.turns.length;
  useEffect(() => {
    if (transcript.current) transcript.current.scrollTop = transcript.current.scrollHeight;
  }, [key, pendingKey, turnCount]);

  function setMessage(message: string) {
    setSessions((previous) => ({ ...previous, [key]: { turns: previous[key]?.turns ?? [], message } }));
  }
  async function send(event: FormEvent) {
    event.preventDefault();
    const message = session.message.trim();
    if (!message || pendingKey) return;
    if (message.length > 500) {
      setError("Votre message doit contenir au maximum 500 caractères.");
      return;
    }
    setError("");
    setPendingKey(key);
    try {
      await new Promise<void>((resolve) => window.setTimeout(resolve, 140));
      const reply = respond(message, module, mode, context, session.turns.length > 0);
      setSessions((previous) => ({ ...previous,
        [key]: { turns: [...session.turns.slice(-19), { message, reply }], message: "" },
      }));
    } catch {
      setError("La simulation a rencontré une erreur. Vous pouvez renvoyer votre message.");
    } finally {
      setPendingKey(null);
    }
  }

  return <>
    <section className="participant-intro">
      <div>
        <p className="eyebrow"><BookOpen size={16} aria-hidden="true" /> Espace participant</p>
        <h1>Mon tuteur pédagogique</h1>
        <p className="intro-copy">Explorez un parcours fictif de formation de formateurs, à votre rythme.</p>
      </div>
      <nav className="view-nav" aria-label="Espace participant">
        <Button variant={view === "tutor" ? "default" : "outline"} aria-pressed={view === "tutor"} onClick={() => setView("tutor")}>Tuteur</Button>
        <Button variant={view === "progress" ? "default" : "outline"} aria-pressed={view === "progress"}
          onClick={() => setView("progress")}><TrendingUp size={16} aria-hidden="true" /> Ma progression</Button>
      </nav>
    </section>
    {view === "progress" ? <section className="panel simple-panel">
      <h2>Mes observations formatives</h2>
      {readProgress(context).map((row) => <article className="observation" key={row.competency_id}>
        <h3>{row.competency_id} · {row.status}</h3>
        {row.observations.map((observation) => <dl key={observation.date}>
          <div><dt>Date</dt><dd><time dateTime={observation.date}>{new Intl.DateTimeFormat("fr-CH", { dateStyle: "long", timeZone: "UTC" }).format(new Date(observation.date))}</time></dd></div>
          <div><dt>Critère</dt><dd>{observation.criterion}</dd></div>
          <div><dt>Niveau d’aide</dt><dd>{observation.assistance}</dd></div>
          <div><dt>Statut de revue</dt><dd>{observation.review_status}</dd></div>
        </dl>)}
        <p>{row.feedback}</p>
      </article>)}
    </section> : <div className="workspace">
      <aside className="panel sidebar" aria-label="Contexte du tuteur">
        <label className="field-label" htmlFor="module">Étape du parcours</label>
        <select id="module" className="select module-select" value={module} disabled={pendingKey !== null}
          onChange={(event) => {
            if (isModule(event.target.value)) setModule(event.target.value);
            setError("");
          }}>
          {modules.map(({ id, title }) => <option key={id} value={id}>{id} · {title}</option>)}
        </select>
        <h2>Mode pédagogique</h2>
        <div className="mode-list">
          {modeIds.map((id) => {
            const ModeIcon = modeIcons[id];
            return <button type="button" className="mode-option" aria-pressed={mode === id} key={id}
              disabled={pendingKey !== null} onClick={() => { setMode(id); setError(""); }}>
              <ModeIcon size={18} aria-hidden="true" /><span>{modes[id].label}</span><small>{id}</small>
            </button>;
          })}
        </div>
      </aside>
      <section className="panel chat" aria-labelledby="chat-title">
        <header className="chat-header">
          <span className="mode-icon"><Icon size={23} aria-hidden="true" /></span>
          <div><p>{module} · {selectedModule?.title}</p><h2 id="chat-title">{modes[mode].label}</h2></div>
        </header>
        <div className="transcript" ref={transcript} role="log" aria-label="Fil de conversation" aria-relevant="additions" tabIndex={0}>
          {session.turns.length === 0 ? <div className="welcome">
            <MessageCircle size={28} aria-hidden="true" />
            <h3>Comment puis-je vous aider&nbsp;?</h3>
            <p>Écrivez votre demande ou essayez cette suggestion.</p>
            <Button variant="outline" onClick={() => { setMessage(modes[mode].prompt); input.current?.focus(); }}>
              {modes[mode].prompt} <ArrowUpRight size={15} aria-hidden="true" />
            </Button>
          </div> : session.turns.map((turn, index) => <article className="turn" key={index}>
            <p className="user-message"><span className="sr-only">Vous. </span>{turn.message}</p>
            <div className="tutor-message">
              <p><span className="sr-only">Tuteur. </span>{turn.reply.text}</p>
              {turn.reply.lines.length > 0 && <ul>{turn.reply.lines.map((line, i) => <li key={i}>{line}</li>)}</ul>}
              {turn.reply.sources.length > 0 && <details>
                <summary>Sources fictives ({turn.reply.sources.length})</summary>
                <ul>{turn.reply.sources.map((source, i) => <li key={`${source.id}-${i}`}>{source.id} · {source.title} · {source.location}</li>)}</ul>
              </details>}
              {turn.reply.strategies.length > 0 && <p className="strategy">{turn.reply.strategies.map((id) => `${id} · ${strategies[id]}`).join(" / ")}</p>}
            </div>
          </article>)}
          {pendingKey === key && <p className="waiting" role="status">Préparation de la réponse…</p>}
        </div>
        <form className="composer" onSubmit={(event) => { void send(event); }}>
          <label htmlFor="message">Votre message</label>
          <textarea id="message" ref={input} rows={2} value={session.message} maxLength={500}
            disabled={pendingKey !== null} aria-describedby="message-hint"
            placeholder="Écrivez au tuteur…" onChange={(event) => setMessage(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && (event.metaKey || event.ctrlKey) && !event.nativeEvent.isComposing) {
                event.preventDefault();
                event.currentTarget.form?.requestSubmit();
              }
            }} />
          <div className="composer-actions">
            <small id="message-hint">Situation fictive uniquement · Ctrl ou ⌘ + Entrée pour envoyer</small>
            <Button type="submit" disabled={!session.message.trim() || pendingKey !== null}><Send size={16} aria-hidden="true" /> Envoyer</Button>
          </div>
          {error && <p role="alert">{error}</p>}
        </form>
      </section>
    </div>}
  </>;
}

function Trainer() {
  return <section className="panel simple-panel">
    <p className="eyebrow"><BookOpen size={16} aria-hidden="true" /> Espace formateur</p>
    <h1>Préparer la revue pédagogique</h1>
    <p className="intro-copy">Examinez les six modes du tuteur et les stratégies disponibles dans la simulation.</p>
    <ul className="role-grid">{modeIds.map((id) => <li key={id}><h2>{id} · {modes[id].label}</h2>
      <p>{modes[id].strategies.map((strategy) => strategies[strategy]).join(" · ")}</p></li>)}</ul>
  </section>;
}

function Admin() {
  return <section className="panel simple-panel">
    <p className="eyebrow"><ShieldCheck size={16} aria-hidden="true" /> Espace administrateur</p>
    <h1>Diagnostic de simulation</h1>
    <p className="intro-copy">État du démonstrateur local en lecture seule.</p>
    <dl className="role-grid">
      <div><dt>Routeur</dt><dd>Règles déterministes · version locale 1.1</dd></div>
      <div><dt>Outils métiers</dt><dd>5 adaptateurs fictifs en lecture seule</dd></div>
      <div><dt>Registre de simulation</dt><dd>{registry.length} fiches conceptuelles fictives</dd></div>
      <div><dt>Services distants</dt><dd>Aucun client chargé</dd></div>
    </dl>
  </section>;
}
