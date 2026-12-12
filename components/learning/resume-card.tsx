import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { ProgressBar } from "@astryxdesign/core/ProgressBar";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { HStack } from "@astryxdesign/core/HStack";
import { TechMark, techStyle } from "@/components/jnana/tech-mark";
import { Icon } from "@/components/shell/icons";
import type { Resume } from "@/lib/learn/resume";
import styles from "./dash.module.css";

/** The wide card above the tabs: the lesson to pick up, or a first lesson for someone new. */
export function ResumeCard({ resume }: { resume: Resume }) {
  const resuming = resume.kind === "resume";
  const href = resume.playable ? `/lesson/${resume.lesson.id}` : `/course/${resume.card.id}`;
  return (
    <Card padding={0} aria-label={resuming ? "Continue where you left off" : "Start your first lesson"} role="region">
      <div className={styles.resume}>
        <div className={styles.resumeThumb} style={techStyle(resume.card.topic)}>
          <TechMark topic={resume.card.topic} size={72} />
        </div>
        <VStack gap={3} padding={5} justify="center">
          <span className={styles.eyebrow}>{resuming ? "Continue where you left off" : "Start your first lesson"}</span>
          <h2 className={styles.lessonTitle}>{resume.lesson.title}</h2>
          <Text color="secondary">{resume.card.title}</Text>
          {resuming && (
            <VStack gap={1.5}>
              <ProgressBar label={`${resume.card.title} progress`} isLabelHidden value={resume.percent} />
              <Text type="supporting" weight="semibold" color="accent">{resume.percent}% complete</Text>
            </VStack>
          )}
          <HStack>
            <Button variant="primary" size="lg" label={resuming ? "Resume" : "Start"} href={href} icon={<Icon name="play" size={16} />} />
          </HStack>
        </VStack>
      </div>
    </Card>
  );
}
