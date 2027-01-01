import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource/caprasimo/400.css";
import "@fontsource-variable/jost/wght.css";
import { LocalTides } from "./LocalTides";
import "./styles.css";

createRoot(document.getElementById("root")!).render(<StrictMode><LocalTides /></StrictMode>);
