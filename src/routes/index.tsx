import { createFileRoute } from "@tanstack/react-router";
import { StreamApp } from "@/components/stream-app";

export const Route = createFileRoute("/")({ component: Home });

function Home() {
  return <StreamApp />;
}
