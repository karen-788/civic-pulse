import type { Metadata } from "next";

export const metadata: Metadata = { title: "About · CivicPulse" };

// Bios are from each person's LinkedIn "About" section, in their own words.
const TEAM = [
  {
    name: "Karen Li",
    headline: "Founder at Stealth | Building community infrastructure",
    linkedin: "https://www.linkedin.com/in/karen-li7",
    bio: [
      "I’m passionate about building community infrastructure through finance, technology, and human connection. Across public finance, startups, and social impact work, I’ve focused on creating systems, partnerships, and platforms that help communities grow.",
      "Currently, I am building a platform to unlock more capital from donor-advised funds and make due diligence on investments and donations more efficient, so more money reaches mission-driven organizations.",
      "Previously, I co-built HilltopSecurities’ Housing Underwriting Group that empowers communities across the country to support affordable housing. I also led the founding growth team at SubWire, an early-stage startup dedicated to strengthening live event engagement and community interaction.",
      "Across all of my experiences, the common thread has been curiosity about how people connect, organize, and create lasting impact together.",
      "Let’s work together to build new initiatives. Feel free to reach out anytime if you would like to collaborate. Always happy to chat!",
    ],
  },
  {
    name: "Surbhit Pratik",
    headline: "Software Engineer | AI/ML • RAG & LLM Agents • Python, LangGraph, PyTorch | MS CS @ USC",
    linkedin: "https://www.linkedin.com/in/surbhit-pratik",
    bio: [
      "Software engineer specializing in production AI systems — I've built RAG pipelines, LLM agents, and analytics platforms that solve real business problems, backed by an MS in Computer Science from USC and published research in audio deepfake detection.",
      "Most recently, I worked on the analytics stack at a game development studio, building Firebase Analytics event tracking, BigQuery data pipelines, and Looker Studio dashboards that drove product decisions. On the AI side, I've developed an enterprise RAG pipeline using LlamaIndex and LangGraph — hands-on experience with the agentic tooling that's defining the next wave of AI products.",
      "Earlier, at Amphenol, I built a C# test-analysis dashboard on SQL Server that cut manual diagnostic effort, and automated Jira/GitHub project setup with a Flask webhook, reducing setup time by 30%. At HighRadius, I developed gradient-boosted models on transactional data that reduced loan repayment date discrepancies by 15%.",
      "Core skills: Python, C++, PyTorch, TensorFlow, RAG, LangGraph, GCP, BigQuery, AWS, Docker, SQL.",
    ],
  },
];

export default function About() {
  return (
    <div className="max-w-3xl space-y-12">
      <section>
        <h1 className="display">
          About <em>CivicPulse</em>
        </h1>
        <div className="mt-6 space-y-4 text-lg leading-relaxed text-ink/80">
          <p>
            When something happens in a city, like an attack on a train platform, a shooting, an immigration raid or a budget cut, people want to help.
            Most don&apos;t know who is already doing the work. The organizations closest to the problem are often small, post in their own channels and
            languages, and don&apos;t show up in search.
          </p>
          <p>
            CivicPulse helps you find them. Ask about any city or issue and it reads the live news and the web, finds the local
            groups that are responding, and shows what they need and how you can help. Every claim links to its source.
          </p>
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="heading">How it works</h2>
        <ul className="space-y-2 leading-relaxed text-ink/80">
          <li>
            <span className="font-semibold text-ink">Live search.</span> Tavily searches the news and the web for each city: recent incidents, policy,
            budgets and the organizations working on them.
          </li>
          <li>
            <span className="font-semibold text-ink">Read and sorted by Claude.</span> Claude reads what Tavily finds, sorts it into news and policy, links it
            to the organizations involved and answers questions in plain language.
          </li>
          <li>
            <span className="font-semibold text-ink">Any city.</span> The first question about a new city builds its directory from the web. San Francisco also
            has a hand-checked starter list and a policy tracker.
          </li>
        </ul>
      </section>

      <section className="space-y-6">
        <div>
          <h2 className="heading">Who built it</h2>
          <p className="mt-3 leading-relaxed text-ink/80">
            Karen and Surbhit built CivicPulse at the Claude Community × Tavily Build Day in San Francisco on December 12, 2026, a one-day hackathon held in
            ten US cities at once.
          </p>
        </div>
        <div className="grid gap-4">
          {TEAM.map((p) => (
            <article key={p.name} className="card space-y-3">
              <div>
                <h3 className="font-serif text-2xl leading-none">{p.name}</h3>
                <div className="mt-1 text-sm font-medium text-ink/70">{p.headline}</div>
              </div>
              {p.bio.map((para) => (
                <p key={para.slice(0, 40)} className="text-sm leading-relaxed text-ink/80">{para}</p>
              ))}
              <a href={p.linkedin} target="_blank" rel="noreferrer" className="inline-block text-sm font-semibold text-forest hover:underline">
                LinkedIn
              </a>
            </article>
          ))}
        </div>
        <p className="leading-relaxed text-ink/80">
          Questions about CivicPulse? Feel free to message{" "}
          <a href={TEAM[0].linkedin} target="_blank" rel="noreferrer" className="font-semibold text-forest hover:underline">
            Karen
          </a>{" "}
          or{" "}
          <a href={TEAM[1].linkedin} target="_blank" rel="noreferrer" className="font-semibold text-forest hover:underline">
            Surbhit
          </a>{" "}
          on LinkedIn.
        </p>
      </section>
    </div>
  );
}
