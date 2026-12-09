import AgentIcon from "@/components/AgentIcons";
type Agent = {
  id: "mastermind" | "workhorse" | "devils_advocate";
  number: string;
  initials: string;
  name: string;
  role: string;
  accentClass: string;
  bulletDotClass: string;
  avatarClass: string;
  bullets: readonly string[];
};

const AGENTS: readonly Agent[] = [
  {
    id: "mastermind",
    number: "01",
    initials: "MM",
    name: "Mastermind",
    role: "The strategist who maps the work.",
    accentClass: "text-mm",
    bulletDotClass: "bg-mm",
    avatarClass: "bg-mm-soft text-mm",
    bullets: ["Breaks the brief into clear steps", "Plans schedule, budget and checklist"],
  },
  {
    id: "workhorse",
    number: "02",
    initials: "WH",
    name: "Workhorse",
    role: "The builder who gets it done.",
    accentClass: "text-wh",
    bulletDotClass: "bg-wh",
    avatarClass: "bg-wh-soft text-wh",
    bullets: ["Builds a practical event plan", "Revises the details when asked"],
  },
  {
    id: "devils_advocate",
    number: "03",
    initials: "DA",
    name: "Devil's Advocate",
    role: "The critic who checks every corner.",
    accentClass: "text-da",
    bulletDotClass: "bg-da",
    avatarClass: "bg-da-soft text-da",
    bullets: ["Catches clashes and overspending", "Reviews for practical risks"],
  },
];

/** Static overview of the three-agent planning and revision workflow shown on the home page. */
export default function HowItWorks() {
  return (
    <section aria-labelledby="how-it-works-heading" className="no-print mt-12">
      <header className="mb-6">
        <p className="eyebrow">How it works</p>
        <h2
          id="how-it-works-heading"
          className="mt-2 font-display text-4xl leading-[1.05] text-ink sm:text-5xl"
        >
          A planner, a builder and a critic.
        </h2>
      </header>

      <div className="grid gap-4 md:grid-cols-3">
        {AGENTS.map((agent, index) => (
          <article
            key={agent.id}
            data-cursor-tone={agent.id === "mastermind" ? "mm" : agent.id === "workhorse" ? "wh" : "da"}
            className="card card-interactive animate-enter p-5 sm:p-6"
            style={{ animationDelay: `${index * 35}ms` }}
          >
            <div className="flex items-center justify-between">
              <span className={`font-mono text-[13px] tabular-nums ${agent.accentClass}`}>
                {agent.number}
              </span>
              <span
                aria-hidden="true"
                className={`flex h-8 w-8 items-center justify-center rounded-lg text-[11px] font-semibold ${agent.avatarClass}`}
              >
                <AgentIcon agent={agent.id} className="h-[18px] w-[18px]" />
              </span>
            </div>
            <h3 className="h2 mt-4">{agent.name}</h3>
            <p className="mt-1 text-[13px] text-ink-3">{agent.role}</p>
            <ul className="mt-4 space-y-2 border-t border-line pt-4">
              {agent.bullets.map((bullet) => (
                <li key={bullet} className="flex gap-2 text-[13px] text-ink-2">
                  <span aria-hidden="true" className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${agent.bulletDotClass}`} />
                  <span>{bullet}</span>
                </li>
              ))}
            </ul>
          </article>
        ))}
      </div>

      <div className="mt-4 border-t border-line pt-4">
        <p className="text-center text-[13px] text-ink-3">
          Rule checks in code <span aria-hidden="true">·</span> Up to 3 review rounds{" "}
          <span aria-hidden="true">·</span> Verified only when nothing critical is left
        </p>
      </div>
    </section>
  );
}
