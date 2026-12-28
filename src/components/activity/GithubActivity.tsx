import { getContributions } from "@/lib/github";
import { site } from "@/data/site";
import { ActivityStage } from "./ActivityStage";

/**
 * The activity section. It opens on the Skyline Demo (a simulated year, labelled as such) and
 * switches to the real one: the public contribution calendar, read when the page is built and
 * refreshed in the background (ISR). If GitHub cannot be read, the live view says so.
 */
export async function GithubActivity() {
  const user = site.githubUser;
  const days = await getContributions(user);
  return <ActivityStage days={days} user={user} profileUrl={`https://github.com/${user}`} />;
}
