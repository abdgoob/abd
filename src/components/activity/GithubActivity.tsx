import { getContributions } from "@/lib/github";
import { site } from "@/data/site";
import { ActivityStage } from "./ActivityStage";

/**
 * The year on GitHub, read from the public contribution calendar when the page is built and
 * refreshed in the background (ISR). If GitHub cannot be read, the section says where to look
 * instead of drawing an empty or invented year.
 */
export async function GithubActivity() {
  const user = site.githubUser;
  const profileUrl = `https://github.com/${user}`;
  const days = await getContributions(user);

  if (!days?.length) {
    return (
      <section id="activity" className="activity" data-activity-state="unavailable" aria-labelledby="activity-title">
        <div className="activity__stage">
          <header className="activity__head">
            <p className="activity__kicker">GitHub activity</p>
          </header>
          <h2 id="activity-title" className="activity__title">
            <span className="activity__line">The year in code</span>
            <span className="activity__line">lives on GitHub.</span>
          </h2>
          <a className="activity__profile" href={profileUrl} target="_blank" rel="noopener noreferrer">
            See @{user} on GitHub <span aria-hidden="true">↗</span>
          </a>
        </div>
      </section>
    );
  }

  return <ActivityStage days={days} user={user} profileUrl={profileUrl} />;
}
