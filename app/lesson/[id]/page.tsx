import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { compile } from "@/lib/lesson/compile";
import { loadCurriculum } from "@/lib/curriculum/load";
import { lessonContext } from "@/lib/curriculum/plan";
import { lessonIds, loadLesson } from "@/lib/lesson/load";
import { ScrimPlayer } from "./scrim-player";

export async function generateStaticParams() {
  return lessonIds().map((id) => ({ id }));
}

export async function generateMetadata({ params }: PageProps<"/lesson/[id]">): Promise<Metadata> {
  const lesson = loadLesson((await params).id);
  return { title: lesson ? `${lesson.title} · CodeScrim` : "CodeScrim" };
}

export default function LessonPage({ params }: PageProps<"/lesson/[id]">) {
  return (
    <Suspense fallback={<Skeleton height="100dvh" />}>
      {params.then(({ id }) => (
        <Lesson id={id} />
      ))}
    </Suspense>
  );
}

function Lesson({ id }: { id: string }) {
  const lesson = loadLesson(id);
  if (!lesson) notFound();
  return (
    <ScrimPlayer
      key={lesson.id}
      title={lesson.title}
      starterFiles={lesson.files}
      timeline={compile(lesson)}
      context={lessonContext(loadCurriculum().curriculum, lesson.id)}
    />
  );
}
