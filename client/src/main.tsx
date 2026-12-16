import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import "./index.css";
import App from "./App.tsx";
import GameReplay from "./components/GameReplay.tsx";
import HistoryList from "./components/HistoryList.tsx";
import Play from "./components/Play.tsx";
import Welcome from "./components/Welcome.tsx";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Welcome />} />
        <Route path="/play" element={<Play />} />
        <Route path="/history" element={<HistoryList />} />
        <Route path="/history/:gameId" element={<GameReplay />} />
        <Route path="/status" element={<App />} />
      </Routes>
    </BrowserRouter>
  </StrictMode>,
);
