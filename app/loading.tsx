import { Skeleton } from "@astryxdesign/core/Skeleton";
import { VStack } from "@astryxdesign/core/VStack";

export default function Loading() {
  return (
    <VStack gap={4} padding={6} aria-busy="true">
      <Skeleton height={24} width={160} />
      <Skeleton height={48} width="60%" />
      <Skeleton height={160} />
    </VStack>
  );
}
