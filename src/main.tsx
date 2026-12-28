import { createRoot } from "react-dom/client";
import "@fontsource-variable/inter";
import "@fontsource/barlow-condensed/latin-800-italic.css";
import "./style.css";
import { Studio } from "./Studio";
import { loadSample } from "./utils/media";

const root = createRoot(document.getElementById("root")!);
loadSample()
  .then((sample) => root.render(<Studio sample={sample} />))
  .catch(() =>
    root.render(<p role="alert">Unable to load the studio. Reload the page to retry.</p>),
  );
