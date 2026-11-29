import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import { ErrorBoundary } from "./components/common/ErrorBoundary.tsx";
import { fetchInitialAqiWithTimeout, startInitialAqiPrefetch } from "./lib/initialAqiPrefetch.ts";
import "./index.css";

void startInitialAqiPrefetch();

async function bootstrap(): Promise<void> {
  const initialAqi = await fetchInitialAqiWithTimeout(180);
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <ErrorBoundary fallbackTitle="Unable to render AirHabit">
        <App initialAqi={initialAqi} />
      </ErrorBoundary>
    </StrictMode>
  );
}

void bootstrap();
