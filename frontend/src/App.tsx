import { Routes, Route } from "react-router-dom";
import Home from "@/pages/Home";
import GameWorld from "@/pages/GameWorld";

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/game/:roomCode" element={<GameWorld />} />
    </Routes>
  );
}
