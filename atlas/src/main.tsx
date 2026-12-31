import { Component, StrictMode, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import "./styles/atlas.css";
import "./styles/orbit.css";
import "./styles/studio.css";

class Recovery extends Component<{ children: ReactNode }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <div className="loading-screen" role="alert">
        olric.app
        <button
          className="recover"
          onClick={() => this.setState({ failed: false })}
        >
          {{
            tr: "Tekrar dene",
            en: "Retry",
            es: "Reintentar",
            de: "Erneut versuchen",
          }[document.documentElement.lang] || "Retry"}
        </button>
      </div>
    ) : (
      this.props.children
    );
  }
}
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Recovery>
      <App />
    </Recovery>
  </StrictMode>,
);
