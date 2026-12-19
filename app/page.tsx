import { Workstation } from "@/components/Workstation";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-7xl flex-col gap-4 p-4 lg:px-8">
      <header className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <h1 className="text-xl font-bold">Tray check</h1>
        <p className="text-sm text-muted">
          Live video, object detection and human review. A prototype with household objects, not a medical device.
        </p>
      </header>
      <Workstation />
    </main>
  );
}
