"use client";

import { useEffect, useState } from "react";
import { Badge } from "@astryxdesign/core/Badge";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { HStack } from "@astryxdesign/core/HStack";
import { ProgressBar } from "@astryxdesign/core/ProgressBar";
import { Text } from "@astryxdesign/core/Text";
import { TextArea } from "@astryxdesign/core/TextArea";
import { VStack } from "@astryxdesign/core/VStack";

const STARTER = `const drink = "chai";\nconsole.log(drink);`;

/** A 30 second taste of a scrim: it plays, you pause and edit, then run. */
export function MiniPlayer() {
  const [playing, setPlaying] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [code, setCode] = useState(STARTER);
  const [output, setOutput] = useState<string | null>(null);

  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => setSeconds((value) => {
      if (value >= 30) { setPlaying(false); return 30; }
      return value + 1;
    }), 1000);
    return () => window.clearInterval(timer);
  }, [playing]);

  return (
    <Card aria-label="Interactive 30 second lesson demo" role="group">
      <VStack gap={4}>
        <HStack justify="between" align="center">
          <Badge variant="info" label="scrim / variables" />
          <Text type="supporting" color="secondary" hasTabularNumbers>{String(seconds).padStart(2, "0")} / 00:30</Text>
        </HStack>
        <VStack gap={1}>
          <Text type="label" color="accent">Teacher says</Text>
          <Text>{seconds < 15 ? "A variable gives a value a name. Pause me, then try changing it." : "Your turn: change chai to a drink you like."}</Text>
        </VStack>
        <TextArea label={`index.js · ${playing ? "watching" : "paused — edit me"}`} value={code} onChange={setCode} isReadOnly={playing} rows={3} />
        <ProgressBar label="Lesson progress" isLabelHidden value={(seconds / 30) * 100} />
        <HStack gap={2}>
          <Button variant="primary" label={playing ? "Pause" : seconds >= 30 ? "Replay" : "Play lesson"} onClick={() => { if (seconds >= 30) setSeconds(0); setPlaying((value) => !value); }} />
          <Button label="Run" isDisabled={playing} onClick={() => setOutput(code.match(/console\.log\(([^)]+)\)/)?.[1]?.replace(/["']/g, "") ?? "Run your code")} />
        </HStack>
        {output && <Text role="status">Console: <strong>{output}</strong></Text>}
      </VStack>
    </Card>
  );
}
