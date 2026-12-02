import { useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NuqsAdapter } from "nuqs/adapters/react";
import { ControlsProvider } from "@/components/controls";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Client } from "./client";
import { searchParamsCache } from "./schema";

export default function ExamplePage() {
  const [client] = useState(() => new QueryClient());
  const [initialState] = useState(() => searchParamsCache.parse(Object.fromEntries(new URLSearchParams(window.location.search))));
  return <QueryClientProvider client={client}><NuqsAdapter><TooltipProvider><ControlsProvider>
    <main className="flex h-svh flex-col p-4">
      <div className="mb-3 flex items-center justify-between"><h1 className="text-xl font-semibold">Data table example</h1><a className="underline" href="/">Back to B Counting</a></div>
      <div className="min-h-0 flex-1"><Client initialState={initialState} /></div>
    </main>
  </ControlsProvider></TooltipProvider></NuqsAdapter></QueryClientProvider>;
}
