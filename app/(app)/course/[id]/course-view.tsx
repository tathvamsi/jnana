"use client";

import { Avatar } from "@astryxdesign/core/Avatar";
import { Badge } from "@astryxdesign/core/Badge";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Collapsible, CollapsibleGroup } from "@astryxdesign/core/Collapsible";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { Grid } from "@astryxdesign/core/Grid";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Link } from "@astryxdesign/core/Link";
import { ProgressBar } from "@astryxdesign/core/ProgressBar";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { PageFrame } from "@/components/learning/page-frame";
import { useJourney } from "@/components/learning/use-journey";
import type { Plan } from "@/lib/curriculum/plan";
import { courseLessons, courseProgress, moduleProgress, nextLesson } from "@/lib/player/journey";

interface Meta {
  title: string;
  tech: string;
  level: string;
  progression?: string;
  jobReadyMilestone?: string;
  hours: number;
  whoItsFor: string;
  build: string[];
  objectives: string[];
  prerequisites: string[];
  techVersion: string;
  reviewed: string;
}

const minutes = (sec: number) => Math.ceil(sec / 60);
const Eyebrow = ({ children }: { children: string }) => <Text type="label" color="accent">{children}</Text>;
const Bullets = ({ items }: { items: string[] }) => <VStack gap={2} as="ul">{items.map((item) => <Text as="p" key={item}>✓ {item}</Text>)}</VStack>;

export function CourseView({ course, plan, ready }: { course: Meta; plan: Plan; ready: string[] }) {
  const journey = useJourney();
  const available = new Set(ready);
  const lessons = courseLessons(plan);
  const progress = courseProgress(plan, journey);
  const next = nextLesson(plan, journey);
  const begun = lessons.some((l) => journey.lessons[l.id]);
  // Only lessons that exist as scrims can be opened.
  const target = next && available.has(next.id) ? next : lessons.find((l) => available.has(l.id) && journey.lessons[l.id] !== "done") ?? null;
  const watchMin = minutes(lessons.reduce((sum, l) => sum + l.durationSec, 0));
  const reviewed = new Date(`${course.reviewed}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  const facts: [string, string][] = [
    [`${course.hours} hours`, "to complete"],
    [course.level, "level"],
    [`${lessons.length} lessons`, `${watchMin} min of scrims`],
    ["English", "narration & captions"],
    ["Not yet", "certificate"],
  ];

  return (
    <PageFrame title={course.title} width={1000}>
      <VStack gap={8}>
        <Link href="/courses">← All courses</Link>
        <HStack gap={2} wrap="wrap"><Badge variant="info" label={course.level} /><Badge variant="teal" label={course.tech} />{course.progression && <Badge variant="neutral" label={course.progression} />}<Badge variant="neutral" label="free" /></HStack>
        <Grid columns={{ minWidth: 260 }} gap={6}>
          <VStack gap={2} as="ul" aria-label="Course facts">
            {facts.map(([big, small]) => <HStack as="li" key={small} gap={2} align="center"><Text weight="semibold">{big}</Text><Text type="supporting" color="secondary">{small}</Text></HStack>)}
          </VStack>
          <Card>
            <VStack gap={3}>
              {begun && <ProgressBar label={`${progress.done} of ${progress.total} lessons`} value={progress.percent} hasValueLabel />}
              {target ? (
                <Button variant="primary" size="lg" href={`/lesson/${target.id}`} label={`${begun ? `Resume · ${progress.percent}%` : "Start course"} ↗`} />
              ) : (
                <Button size="lg" isDisabled label={progress.percent === 100 ? "Completed ✓" : "Lessons coming soon"} />
              )}
              {target && <Text type="supporting" color="secondary">{begun ? "Next" : "First"}: {target.title}</Text>}
            </VStack>
          </Card>
        </Grid>

        <Grid columns={{ minWidth: 260 }} gap={6}>
          <VStack gap={2}><Eyebrow>WHO IT&apos;S FOR</Eyebrow><Text type="large">{course.whoItsFor}</Text></VStack>
          <VStack gap={2}><Eyebrow>WHAT YOU&apos;LL BUILD</Eyebrow><Bullets items={course.build} /></VStack>
        </Grid>

        <VStack gap={4} as="section" aria-labelledby="modules-heading">
          <HStack justify="between" align="end">
            <VStack gap={1}><Eyebrow>THE PLAN</Eyebrow><Heading level={2} id="modules-heading">Modules</Heading></VStack>
            <Text type="supporting" color="secondary">{plan.modules.length} modules · {lessons.length} lessons</Text>
          </HStack>
          <CollapsibleGroup type="multiple" defaultValue={[plan.modules[0]?.id ?? ""]} hasDividers>
            {plan.modules.map((module, index) => {
              const mp = moduleProgress(module, journey);
              const min = minutes(module.lessons.reduce((s, l) => s + l.durationSec, 0));
              return (
                <Collapsible
                  key={module.id}
                  value={module.id}
                  trigger={
                    <HStack justify="between" align="center" gap={3} width="100%">
                      <HStack gap={3} align="center">
                        <Text color="secondary" hasTabularNumbers>{String(index + 1).padStart(2, "0")}</Text>
                        <VStack gap={0.5}><Text weight="semibold">{module.title.replace(/^(Project|Practice): /, "")}</Text><Text type="supporting" color="secondary">{module.stage ? `${module.stage} · ` : ""}{module.kind === "project" ? "Project" : "Practice"} · {min} min</Text></VStack>
                      </HStack>
                      <Text type="supporting" color="secondary" aria-label={`${mp.done} of ${mp.total} lessons done`}>{mp.done}/{mp.total}</Text>
                    </HStack>
                  }
                >
                  <VStack gap={3}>
                    <VStack gap={2}>
                      <Text color="secondary">{module.summary}</Text>
                      {module.learningObjectives?.map((objective) => <Text key={objective} type="supporting" color="secondary">✓ {objective}</Text>)}
                      {module.portfolioArtifact && <Text type="supporting" color="secondary">Portfolio artifact: {module.portfolioArtifact}</Text>}
                      {module.assessment && <Text type="supporting" color="secondary">Done when: {module.assessment}</Text>}
                    </VStack>
                    <VStack gap={1} as="ol">
                    {module.lessons.map((lesson) => {
                      const done = journey.lessons[lesson.id] === "done";
                      const open = available.has(lesson.id);
                      return <li key={lesson.id}>
                        <VStack gap={2}>
                        <HStack gap={3} align="center" justify="between" width="100%">
                          <HStack gap={3} align="center">
                            <Text color={done ? "accent" : "secondary"} aria-label={done ? "Completed" : "Not completed"}>{done ? "✓" : "○"}</Text>
                            <VStack gap={0.5}>{open ? <Link href={`/lesson/${lesson.id}`}><Text weight="semibold">{lesson.title}</Text></Link> : <Text weight="semibold">{lesson.title}</Text>}<Text type="supporting" color="secondary">{lesson.summary}</Text></VStack>
                          </HStack>
                          <VStack gap={0.5} align="end"><Text type="supporting" color="secondary">{minutes(lesson.durationSec)} min</Text>{!open && <Text type="label" color="secondary">Coming soon</Text>}</VStack>
                        </HStack>
                        {lesson.teachingPlan && <details>
                          <summary>Teaching and video plan</summary>
                          <VStack gap={2}>
                            <Text><strong>Goal:</strong> {lesson.teachingPlan.objective}</Text>
                            <Text color="secondary"><strong>Before this lesson:</strong> {lesson.teachingPlan.priorKnowledge.join("; ") || "No prior programming knowledge required."}</Text>
                            <Text color="secondary"><strong>Worked example:</strong> {lesson.teachingPlan.workedExample}</Text>
                            <Text color="secondary"><strong>Guided practice:</strong> {lesson.teachingPlan.guidedPractice}</Text>
                            <Text color="secondary"><strong>Common mistake:</strong> {lesson.teachingPlan.commonMistake}</Text>
                            <Text color="secondary"><strong>Success check:</strong> {lesson.teachingPlan.successCriteria.join("; ")}</Text>
                            {lesson.videoPlan && <VStack gap={1} as="ol" aria-label={`Video sequence for ${lesson.title}`}>
                              {lesson.videoPlan.map((beat) => <li key={`${beat.startSec}-${beat.section}`}><Text color="secondary"><strong>{String(Math.floor(beat.startSec / 60)).padStart(2, "0")}:{String(beat.startSec % 60).padStart(2, "0")} · {beat.section}.</strong> {beat.visual} {beat.narrationGoal} Learner: {beat.learnerAction}</Text></li>)}
                            </VStack>}
                          </VStack>
                        </details>}
                        </VStack>
                      </li>;
                    })}
                    </VStack>
                  </VStack>
                </Collapsible>
              );
            })}
          </CollapsibleGroup>
        </VStack>

        <Grid columns={{ minWidth: 260 }} gap={6}>
          <VStack gap={2}><Eyebrow>LEARNING OBJECTIVES</Eyebrow><Bullets items={course.objectives} /></VStack>
          <VStack gap={2}>
            <Eyebrow>PREREQUISITES</Eyebrow>
            {course.prerequisites.length ? <Bullets items={course.prerequisites} /> : <Text type="large">None. If you can use a browser, you can start.</Text>}
          </VStack>
        </Grid>

        {course.jobReadyMilestone && <Card><VStack gap={2}><Eyebrow>JOB-READY MILESTONE</Eyebrow><Text type="large">{course.jobReadyMilestone}</Text></VStack></Card>}

        <Card>
          <HStack gap={4} align="start">
            <Avatar name="CodeScrim AI" size="lg" tooltip={false} />
            <VStack gap={1}><Eyebrow>YOUR NARRATOR</Eyebrow><Heading level={3}>An AI teacher, with the code on screen</Heading><Text color="secondary">Every scrim is written by AI from a reviewed plan, voiced by open-source text to speech, and its challenges are run before it is published. Reviewed for {course.techVersion} on {reviewed}.</Text></VStack>
          </HStack>
        </Card>

        <VStack gap={3} as="section" aria-labelledby="reviews-heading">
          <VStack gap={1}><Eyebrow>REVIEWS</Eyebrow><Heading level={2} id="reviews-heading">What learners say</Heading></VStack>
          <EmptyState title="No reviews yet." description="Reviews open once the first learners finish this course." />
        </VStack>
      </VStack>
    </PageFrame>
  );
}
