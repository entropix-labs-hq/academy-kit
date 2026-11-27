import { redirect } from "next/navigation";
import { BLOCK1_TRACKS, CHAPTER, TRACKS, trackChapters } from "@/lib/content";
import { getState, isPartner, requireMe } from "@/lib/data";
import { chapterSpans } from "@/lib/video";
import { Onboarding } from "./onboarding";

export const metadata = { title: "Добро пожаловать" };

export default async function Welcome() {
  const me = await requireMe({ onboarded: false });
  if (me.onboarded_at) redirect("/");
  const s = await getState(me);
  // Длительность курса: по таймкодам снятых видео, иначе по оценке из файла курса.
  const len = (key: string) => {
    const c = CHAPTER[key];
    const v = s.videos[c.module];
    const span = v ? chapterSpans(v.chapters, v.duration).find((x) => x.key === key) : null;
    return span ? span.end - span.start : c.est ?? 60;
  };
  const tracks = BLOCK1_TRACKS.map((k) => ({ key: k, title: TRACKS[k].title, who: TRACKS[k].who, minutes: Math.round(trackChapters(k).reduce((a, c) => a + len(c), 0) / 60) }));
  return <Onboarding name={me.name} company={me.company?.name ?? ""} partner={isPartner(me)} suggested={me.tracks} tracks={tracks} />;
}
