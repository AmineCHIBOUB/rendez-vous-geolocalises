import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/onest";
import "./style.css";
import App from "./App.jsx";

createRoot(document.getElementById("racine")).render(<StrictMode><App /></StrictMode>);
