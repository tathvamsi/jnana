import { notFound } from "next/navigation";
import { loadCatalog } from "@/lib/learn/catalog";
import { lessonIds } from "@/lib/lesson/load";
import { CourseView } from "./course-view";

export function generateStaticParams() {
  return loadCatalog().cards.map((card) => ({ id: card.id }));
}

export default async function CourseDetailPage({ params }: PageProps<"/course/[id]">) {
  const { curriculum, plans } = loadCatalog();
  const id = (await params).id;
  const course = curriculum.courses.find((item) => item.id === id);
  const plan = plans.get(id);
  if (!course || !plan) notFound();
  return (
    <><CourseView
        course={{
          title: course.title,
          tech: course.tech,
          level: course.level,
          progression: course.progression,
          jobReadyMilestone: course.jobReadyMilestone,
          hours: course.estimatedHours,
          whoItsFor: course.whoItsFor,
          build: course.whatYoullBuild,
          objectives: course.learningObjectives,
          prerequisites: course.prerequisites,
          techVersion: course.techVersion,
          reviewed: course.lastReviewed,
        }}
        plan={plan}
        ready={lessonIds()}
      /></>
  );
}
