import { useEffect, useRef, useState } from "react";
import { api } from "./services/api";
import LoginPage from "./pages/LoginPage";
import DashboardPage from "./pages/DashboardPage";

function App() {
  const [currentUser, setCurrentUser] = useState(api.getCurrentUser);
  const [message, setMessage] = useState("");
  const messageTimer = useRef();
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem("soundsphere_theme") === "dark" ? "dark" : "light";
    } catch {
      return "light";
    }
  });

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    try {
      localStorage.setItem("soundsphere_theme", theme);
    } catch {
      // The current theme still works when browser storage is unavailable.
    }
  }, [theme]);

  useEffect(() => {
    function syncSession(event) {
      if (event.key === api.sessionKey || event.key === null) {
        setCurrentUser(api.getCurrentUser());
      }
    }

    window.addEventListener("storage", syncSession);
    return () => {
      window.removeEventListener("storage", syncSession);
      clearTimeout(messageTimer.current);
    };
  }, []);

  function toggleTheme() {
    setTheme((currentTheme) => (currentTheme === "light" ? "dark" : "light"));
  }

  function showMessage(text) {
    setMessage(text);
    clearTimeout(messageTimer.current);
    messageTimer.current = setTimeout(() => {
      setMessage("");
    }, 4000);
  }

  async function handleLogin(email, password) {
    try {
      const user = await api.login(email, password);
      setCurrentUser(user);
      showMessage("Login successful.");
    } catch (error) {
      showMessage(error.message);
    }
  }

  async function handleRegister(name, email, password) {
    try {
      const user = await api.register(name, email, password);
      setCurrentUser(user);
      showMessage("Account created successfully.");
    } catch (error) {
      showMessage(error.message);
    }
  }

  function handleLogout() {
    try {
      api.logout();
      setCurrentUser(null);
      setMessage("");
    } catch (error) {
      showMessage(error.message);
    }
  }

  if (!currentUser) {
    return (
      <LoginPage
        onLogin={handleLogin}
        onRegister={handleRegister}
        message={message}
        theme={theme}
        onToggleTheme={toggleTheme}
      />
    );
  }

  return (
    <DashboardPage
      key={currentUser.id}
      currentUser={currentUser}
      onLogout={handleLogout}
      message={message}
      showMessage={showMessage}
      theme={theme}
      onToggleTheme={toggleTheme}
    />
  );
}

export default App;
