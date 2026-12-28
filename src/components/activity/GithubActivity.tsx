import { site } from "@/data/site";
import { ActivityStage } from "./ActivityStage";

/** The GitHub activity section: a labelled, simulated year, and a link to the real profile. */
export function GithubActivity() {
  const user = site.githubUser;
  return <ActivityStage user={user} profileUrl={`https://github.com/${user}`} />;
}
