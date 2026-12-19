"use client";

import { Component, type ReactNode } from "react";

interface Props {
  children: ReactNode;
  /** A new key clears an earlier failure, such as a different caption. */
  resetKey?: string;
}

/** A bug in the captions shows a small notice. The editor and the audio carry on. */
export class CaptionBoundary extends Component<Props, { failedFor: string | null }> {
  state = { failedFor: null as string | null };

  static getDerivedStateFromError() {
    return { failedFor: "" };
  }

  componentDidCatch(error: Error) {
    console.error("[codescrim] captions failed:", error);
  }

  render() {
    if (this.state.failedFor !== null) {
      return <p className="pl-caption-off" role="status">Captions unavailable</p>;
    }
    return this.props.children;
  }
}
