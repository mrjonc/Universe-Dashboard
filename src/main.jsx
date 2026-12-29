import React, { createElement, lazy, Suspense } from "react";
import ReactDOM from "react-dom/client";
import { createBrowserRouter, RouterProvider } from "react-router-dom";
import App from "./App.jsx";
import LoadingSpinner from "./components/LoadingSpinner.jsx";
import ProtectedRoute from "./components/ProtectedRoute.jsx";
import { AuthProvider } from "./context/AuthContext.jsx";
import "./index.css";

function createLazyElement(loader) {
  return (
    <Suspense fallback={<LoadingSpinner />}>
      {createElement(lazy(loader))}
    </Suspense>
  );
}

const router = createBrowserRouter([
  {
    path: "/login",
    element: createLazyElement(() => import("./pages/Auth/Login.jsx")),
  },
  {
    path: "/register",
    element: createLazyElement(() => import("./pages/Auth/Register.jsx")),
  },
  {
    path: "/",
    element: (
      <ProtectedRoute>
        <App />
      </ProtectedRoute>
    ),
    children: [
      {
        path: "/",
        element: createLazyElement(
          () => import("./pages/Calendar/Calendar.jsx"),
        ),
      },
      {
        path: "/roster",
        element: createLazyElement(() => import("./pages/Roster/Roster.jsx")),
      },
      {
        path: "/champions",
        element: createLazyElement(
          () => import("./pages/Champions/Champions.jsx"),
        ),
      },
    ],
  },
]);

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <AuthProvider>
      <RouterProvider router={router} />
    </AuthProvider>
  </React.StrictMode>,
);
