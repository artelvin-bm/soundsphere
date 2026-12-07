import { useState } from "react";
import { Moon, Sun } from "lucide-react";
import logo from "../assets/logo.png";

function LoginPage({ onLogin, onRegister, message, theme, onToggleTheme }) {
  const [loginForm, setLoginForm] = useState({
    email: "",
    password: "",
  });

  const [registerForm, setRegisterForm] = useState({
    name: "",
    email: "",
    password: "",
  });

  function updateLoginField(field, value) {
    setLoginForm({
      ...loginForm,
      [field]: value,
    });
  }

  function updateRegisterField(field, value) {
    setRegisterForm({
      ...registerForm,
      [field]: value,
    });
  }

  function submitLogin(event) {
    event.preventDefault();
    onLogin(loginForm.email, loginForm.password);
  }

  function submitRegister(event) {
    event.preventDefault();
    onRegister(
      registerForm.name,
      registerForm.email,
      registerForm.password
    );
  }

  return (
    <main className="login-page">
      <button
        type="button"
        className="theme-toggle login-theme-toggle"
        onClick={onToggleTheme}
        aria-label="Toggle color theme"
      >
        {theme === "light" ? <Sun size={18} /> : <Moon size={18} />}
        <span>{theme === "light" ? "Light" : "Dark"}</span>
      </button>

      <section className="hero-panel">
        <div className="login-logo-wrap">
          <img src={logo} alt="SoundSphere logo" className="login-logo" />
        </div>

        <h1>SoundSphere</h1>
        <p>
          Manage music projects, organize audio file versions, assign production
          tasks, and track collaboration progress in one workspace.
        </p>

        <p className="quality-box">Demo accounts, projects, and audio stay in this browser.</p>
      </section>

      <section className="auth-panel">
        <h2>Login</h2>

        <form onSubmit={submitLogin} className="form">
          <label htmlFor="login-email">Email</label>
          <input
            id="login-email"
            type="email"
            autoComplete="username"
            required
            value={loginForm.email}
            onChange={(event) =>
              updateLoginField("email", event.target.value)
            }
          />

          <label htmlFor="login-password">Password</label>
          <input
            id="login-password"
            type="password"
            autoComplete="current-password"
            required
            value={loginForm.password}
            onChange={(event) =>
              updateLoginField("password", event.target.value)
            }
          />

          <button type="submit" className="primary-button">
            Login
          </button>
        </form>

        <button
          type="button"
          className="secondary-button demo-login-button"
          onClick={() => onLogin("demo@soundsphere.test", "password123")}
        >
          Use demo account
        </button>

        <div className="divider" />

        <h2>Create Account</h2>

        <form onSubmit={submitRegister} className="form">
          <label htmlFor="register-name">Display Name</label>
          <input
            id="register-name"
            type="text"
            autoComplete="nickname"
            required
            placeholder="Enter your name"
            value={registerForm.name}
            onChange={(event) =>
              updateRegisterField("name", event.target.value)
            }
          />

          <label htmlFor="register-email">Email</label>
          <input
            id="register-email"
            type="email"
            autoComplete="username"
            required
            placeholder="Enter your email"
            value={registerForm.email}
            onChange={(event) =>
              updateRegisterField("email", event.target.value)
            }
          />

          <label htmlFor="register-password">Password</label>
          <input
            id="register-password"
            type="password"
            autoComplete="new-password"
            required
            minLength={6}
            placeholder="Create a password"
            value={registerForm.password}
            onChange={(event) =>
              updateRegisterField("password", event.target.value)
            }
          />

          <button type="submit" className="secondary-button">
            Register
          </button>
        </form>

        {message && <p className="message" role="status">{message}</p>}
      </section>
    </main>
  );
}

export default LoginPage;
