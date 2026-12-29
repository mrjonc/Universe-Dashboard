import { Outlet } from "react-router-dom";
import NavBar from "./components/NavBar.jsx";

export default function App() {
  return (
    <>
      <a className="skipLink" href="#app-main">
        Skip to content
      </a>
      <NavBar />
      <main id="app-main" tabIndex={-1}>
        <Outlet />
      </main>
    </>
  );
}
