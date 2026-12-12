/** Plays a Studio draft in the real player. Not available in production. */
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { compile } from "@/lib/lesson/compile";
import { loadLesson } from "@/lib/lesson/load";
import { ScrimPlayer } from "../../lesson/[id]/scrim-player";

export default function DraftPage({ params }: PageProps<"/draft/[id]">) {
  return (
    <Suspense fallback={<Skeleton height="100dvh" />}>
      {params.then(({ id }) => (
        <Draft id={id} />
      ))}
    </Suspense>
  );
}

async function Draft({ id }: { id: string }) {
  // A draft changes between requests, so it is never prerendered.
  await connection();
  if (process.env.NODE_ENV === "production") notFound();
  const lesson = loadLesson(id, "drafts");
  if (!lesson) notFound();
  return (
    <ScrimPlayer title={lesson.title} starterFiles={lesson.files} timeline={compile(lesson)} />
  );
}
