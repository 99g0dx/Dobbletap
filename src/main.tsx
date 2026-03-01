import { createRoot } from "react-dom/client";
import { QueryClientProvider } from "@tanstack/react-query";
import App from "./App.tsx";
import "./styles/globals.css";
import { queryClient } from "./lib/query-client";

import { BrowserRouter as Router } from "react-router-dom";

const addLinkHint = (rel: "preconnect" | "dns-prefetch", href: string) => {
  if (!href) return;
  if (document.head.querySelector(`link[rel="${rel}"][href="${href}"]`)) return;
  const link = document.createElement("link");
  link.rel = rel;
  link.href = href;
  if (rel === "preconnect") {
    link.crossOrigin = "anonymous";
  }
  document.head.appendChild(link);
};

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
if (supabaseUrl) {
  try {
    const origin = new URL(supabaseUrl).origin;
    addLinkHint("preconnect", origin);
    addLinkHint("dns-prefetch", origin);
  } catch {
    // Ignore invalid URL so app still boots.
  }
}

createRoot(document.getElementById("root")!).render(
  <QueryClientProvider client={queryClient}>
    <Router>
      <App />
    </Router>
  </QueryClientProvider>
);
