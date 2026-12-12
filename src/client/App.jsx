
import { useEffect, useRef, useState } from "react";
import "./styles/main.css";

import { createSpeechRecognition } from "./services/speechRecognition.js";

import {
  understandShopkeeperCommand,
  createConnectedDebt,
  createRepayment
} from "./services/api.js";

/* -------------------- SVG ICONS -------------------- */

function Icon({ name, size = 22 }) {
  const common = {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round",
    strokeLinejoin: "round",
    "aria-hidden": true
  };

  const icons = {
    profile: <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21c0-4.2 3.6-7 8-7s8 2.8 8 7" />
    </>,
    connect: <>
      <path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
      <circle cx="10" cy="7" r="4" />
      <path d="M20 8v6M17 11h6" />
    </>,
    home: <>
      <path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z" />
    </>,
    people: <>
      <circle cx="9" cy="8" r="3.5" />
      <path d="M2.5 20c0-3.5 2.5-5.5 6.5-5.5s6.5 2 6.5 5.5" />
      <path d="M16 5.5a3.5 3.5 0 0 1 0 6.8M18 15c2.2.7 3.5 2.3 3.5 5" />
    </>,
    more: <>
      <circle cx="5" cy="12" r="1" />
      <circle cx="12" cy="12" r="1" />
      <circle cx="19" cy="12" r="1" />
    </>,
    mic: <>
      <rect x="9" y="2" width="6" height="13" rx="3" />
      <path d="M5 11a7 7 0 0 0 14 0M12 18v4M9 22h6" />
    </>,
    arrow: <path d="m9 18 6-6-6-6" />,
    back: <path d="m15 18-6-6 6-6" />,
    close: <path d="m18 6-12 12M6 6l12 12" />,
    search: <>
      <circle cx="10.8" cy="10.8" r="6.8" />
      <path d="m16 16 5 5" />
    </>,
    refresh: <>
      <path d="M20 7v5h-5M4 17v-5h5" />
      <path d="M5.6 9A7 7 0 0 1 18 6l2 6M4 12l2 6a7 7 0 0 0 12.4-3" />
    </>,
    rupee: <>
      <path d="M5 4h14M5 9h14M7 4c7 0 7 8 0 8h-2l9 8" />
    </>,
    check: <path d="m5 12 4 4L19 6" />,
    logout: <>
      <path d="M10 17l5-5-5-5M15 12H3" />
      <path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6" />
    </>
  };

  return <svg {...common}>{icons[name] || null}</svg>;
}

/* -------------------- HELPERS -------------------- */

function createRequestId() {
  if (globalThis.crypto?.randomUUID) {
    return globalThis.crypto.randomUUID();
  }

  return `dukaan-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

async function fetchApi(url, options = {}) {
  const response = await fetch(url, {
    credentials: "include",
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {})
    }
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.error || data.message || "Something went wrong");
  }

  return data;
}

function formatMoney(value) {
  const amount = Number(value || 0);
  return amount.toLocaleString("en-IN", {
    maximumFractionDigits: 2,
    minimumFractionDigits: 2
  });
}

function formatDate(value) {
  if (!value) return "Recently";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "Recently";

  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short"
  });
}

function toPaise(amount) {
  return Math.round(Number(amount || 0) * 100);
}

function normalizePerson(value) {
  return String(value || "").trim().toLowerCase();
}

function personMatches(counterparty, email) {
  return normalizePerson(counterparty) === normalizePerson(email);
}

/* -------------------- MAIN APP -------------------- */

export default function App() {
  const recognitionRef = useRef(null);
  const homeMicPendingRef = useRef(false);

  const [authStatus, setAuthStatus] = useState("loading");
  const [authMode, setAuthMode] = useState("login");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [authError, setAuthError] = useState("");
  const [authLoading, setAuthLoading] = useState(false);
  const [user, setUser] = useState(null);

  const [view, setView] = useState("home");
  const [moreOpen, setMoreOpen] = useState(false);

  const [phase, setPhase] = useState("idle");
  const [commandText, setCommandText] = useState("");
  const [correctionText, setCorrectionText] = useState("");
  const [commandResult, setCommandResult] = useState(null);
  const [transactionResult, setTransactionResult] = useState(null);
  const [requestId, setRequestId] = useState("");
  const [error, setError] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);

  const [debts, setDebts] = useState([]);
  const [debtLoading, setDebtLoading] = useState(false);
  const [debtError, setDebtError] = useState("");
  const [debtMessage, setDebtMessage] = useState("");
  const [debtActionId, setDebtActionId] = useState(null);

  const [selectedConnectionId, setSelectedConnectionId] = useState("");
  const [selectedDebtId, setSelectedDebtId] = useState("");
  const [repaymentsByDebt, setRepaymentsByDebt] = useState({});
  const [repaymentLoadingId, setRepaymentLoadingId] = useState(null);

  const [customers, setCustomers] = useState([]);
  const [selectedLedger, setSelectedLedger] = useState(null);
  const [ledgerLoading, setLedgerLoading] = useState(false);
  const [ledgerError, setLedgerError] = useState("");
  const [customerSearch, setCustomerSearch] = useState("");

  const [connections, setConnections] = useState([]);
  const [connectionEmail, setConnectionEmail] = useState("");
  const [connectionLoading, setConnectionLoading] = useState(false);
  const [connectionActionId, setConnectionActionId] = useState(null);
  const [connectionError, setConnectionError] = useState("");
  const [connectionMessage, setConnectionMessage] = useState("");

  /* -------------------- SESSION -------------------- */

  useEffect(() => {
    let active = true;

    async function checkSession() {
      try {
        const data = await fetchApi("/api/auth/me");

        if (!active) return;

        const currentUser = data.user || data;
        setUser(currentUser);
        setAuthStatus("user");
        setView("home");
      } catch {
        if (!active) return;
        setAuthStatus("guest");
        setView("home");
      }
    }

    checkSession();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (authStatus !== "user") return;

    if (
      view === "home" ||
      view === "borrowed" ||
      view === "lent"
    ) {
      loadDebts();
    }

    if (view === "people") {
      loadConnections();
    }

    if (view === "customers") {
      loadCustomers();
    }
  }, [view, authStatus]);

  useEffect(() => {
    if (view !== "assistant" || !homeMicPendingRef.current) return;

    homeMicPendingRef.current = false;

    const timer = window.setTimeout(() => {
      startListening("command");
    }, 250);

    return () => window.clearTimeout(timer);
  }, [view]);

  /* -------------------- AUTH -------------------- */

  async function handleAuthSubmit(event) {
    event.preventDefault();
    setAuthError("");

    if (!authEmail.trim() || !authPassword) {
      setAuthError("Please enter your email and password.");
      return;
    }

    if (authMode === "signup" && authPassword !== confirmPassword) {
      setAuthError("Passwords do not match.");
      return;
    }

    setAuthLoading(true);

    try {
      const endpoint =
        authMode === "signup"
          ? "/api/auth/signup"
          : "/api/auth/login";

      const data = await fetchApi(endpoint, {
        method: "POST",
        body: JSON.stringify({
          email: authEmail.trim(),
          password: authPassword
        })
      });

      setUser(data.user || data);
      setAuthStatus("user");
      setView("home");
      setAuthPassword("");
      setConfirmPassword("");
    } catch (err) {
      setAuthError(err.message);
    } finally {
      setAuthLoading(false);
    }
  }

  function continueAsGuest() {
    setUser(null);
    setAuthStatus("guest");
    setView("home");
  }

  function openAuth(mode = "login") {
    setAuthMode(mode);
    setAuthError("");
    setView("auth");
  }

  async function handleLogout() {
    try {
      await fetchApi("/api/auth/logout", { method: "POST" });
    } catch {
      // Local logout still proceeds.
    }

    setUser(null);
    setAuthStatus("guest");
    setView("home");
    setMoreOpen(false);
  }

  /* -------------------- NAVIGATION -------------------- */

  function navigateTo(page) {
    setMoreOpen(false);

    if (
      authStatus !== "user" &&
      ["people", "borrowed", "lent", "customers"].includes(page)
    ) {
      openAuth("login");
      return;
    }

    setView(page);
  }

  /* -------------------- DEBTS -------------------- */

  async function loadDebts() {
    if (authStatus !== "user") return;

    setDebtLoading(true);
    setDebtError("");

    try {
      const data = await fetchApi("/api/debts");
      setDebts(data.debts || data || []);
    } catch (err) {
      setDebtError(err.message);
    } finally {
      setDebtLoading(false);
    }
  }

  async function respondToDebt(id, action) {
    setDebtActionId(id);
    setDebtMessage("");
    setDebtError("");

    try {
      await fetchApi(`/api/debts/${id}/respond`, {
        method: "POST",
        body: JSON.stringify({ action })
      });

      setDebtMessage("Updated successfully.");
      await loadDebts();
    } catch (err) {
      setDebtError(err.message);
    } finally {
      setDebtActionId(null);
    }
  }

  async function loadRepayments(debtId) {
    setSelectedDebtId(debtId);

    try {
      const data = await fetchApi(`/api/debts/${debtId}/repayments`);

      setRepaymentsByDebt((previous) => ({
        ...previous,
        [debtId]: data.repayments || data || []
      }));
    } catch (err) {
      setDebtError(err.message);
    }
  }

  async function respondToRepayment(id, action) {
    setRepaymentLoadingId(id);

    try {
      await fetchApi(`/api/repayments/${id}/respond`, {
        method: "POST",
        body: JSON.stringify({ action })
      });

      if (selectedDebtId) {
        await loadRepayments(selectedDebtId);
      }

      await loadDebts();
    } catch (err) {
      setDebtError(err.message);
    } finally {
      setRepaymentLoadingId(null);
    }
  }

  /* -------------------- CONNECTIONS -------------------- */

  async function loadConnections() {
    if (authStatus !== "user") return;

    setConnectionLoading(true);
    setConnectionError("");

    try {
      const data = await fetchApi("/api/connections");
      setConnections(data.connections || data || []);
    } catch (err) {
      setConnectionError(err.message);
    } finally {
      setConnectionLoading(false);
    }
  }

  async function sendConnectionRequest(event) {
    event?.preventDefault();

    if (!connectionEmail.trim()) return;

    setConnectionActionId("new");
    setConnectionMessage("");
    setConnectionError("");

    try {
      await fetchApi("/api/connections/request", {
        method: "POST",
        body: JSON.stringify({
          email: connectionEmail.trim()
        })
      });

      setConnectionEmail("");
      setConnectionMessage("Connection request sent.");
      await loadConnections();
    } catch (err) {
      setConnectionError(err.message);
    } finally {
      setConnectionActionId(null);
    }
  }

  async function respondToConnection(id, action) {
    setConnectionActionId(id);
    setConnectionError("");

    try {
      await fetchApi(`/api/connections/${id}/respond`, {
        method: "POST",
        body: JSON.stringify({ action })
      });

      setConnectionMessage("Connection updated.");
      await loadConnections();
    } catch (err) {
      setConnectionError(err.message);
    } finally {
      setConnectionActionId(null);
    }
  }

  const incomingConnections = connections.filter(
    (item) => item.status === "pending" && item.direction === "incoming"
  );

  const outgoingConnections = connections.filter(
    (item) => item.status === "pending" && item.direction === "outgoing"
  );

  const acceptedConnections = connections.filter(
    (item) => item.status === "accepted"
  );

  /* -------------------- CUSTOMER LEDGER -------------------- */

  async function loadCustomers() {
    if (authStatus !== "user") return;

    setLedgerLoading(true);
    setLedgerError("");

    try {
      const data = await fetchApi("/api/customers");
      setCustomers(data.customers || data || []);
    } catch (err) {
      setLedgerError(err.message);
    } finally {
      setLedgerLoading(false);
    }
  }

  async function openLedger(customer) {
    setSelectedLedger(customer);
    setLedgerLoading(true);
    setLedgerError("");

    try {
      const data = await fetchApi(
        `/api/customers/${customer.id}/ledger`
      );

      setSelectedLedger({
        ...customer,
        ledger: data.ledger || data
      });
    } catch (err) {
      setLedgerError(err.message);
    } finally {
      setLedgerLoading(false);
    }
  }

  function backToCustomers() {
    setSelectedLedger(null);
    setLedgerError("");
  }

  /* -------------------- VOICE ASSISTANT -------------------- */

  function speak(message) {
    if (!("speechSynthesis" in window)) return;

    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(message);
    utterance.lang = "hi-IN";
    window.speechSynthesis.speak(utterance);
  }

  async function processCommand(text) {
    if (!text.trim() || isProcessing) return;

    setIsProcessing(true);
    setError("");
    setCommandResult(null);
    setTransactionResult(null);

    const currentRequestId = createRequestId();
    setRequestId(currentRequestId);
    setCommandText(text);

    try {
      const result = await understandShopkeeperCommand({
        command: text,
        requestId: currentRequestId
      });

      setCommandResult(result);
      setPhase("confirm");
    } catch (err) {
      setError(err.message || "Could not understand that command.");
      setPhase("error");
    } finally {
      setIsProcessing(false);
    }
  }

  async function processCorrection(text) {
    if (!text.trim()) return;
    await processCommand(text);
    setCorrectionText("");
  }

  function startListening() {
    setError("");

    try {
      if (!recognitionRef.current) {
        recognitionRef.current = createSpeechRecognition({
          onResult: (text) => {
            setCommandText(text);
            processCommand(text);
          },
          onError: (message) => {
            setError(message || "Voice recognition failed.");
            setPhase("error");
          },
          onEnd: () => {
            setPhase((current) =>
              current === "listening" ? "idle" : current
            );
          }
        });
      }

      setPhase("listening");
      recognitionRef.current.start();
    } catch (err) {
      setError(err.message || "Microphone could not start.");
      setPhase("error");
    }
  }

  function handleTextCommand(event) {
    event.preventDefault();
    processCommand(commandText);
  }

  function handleTextCorrection(event) {
    event.preventDefault();
    processCorrection(correctionText);
  }

  const matchedConnections = acceptedConnections.filter((connection) => {
    const person =
      connection.otherUser ||
      connection.email ||
      connection.name;

    return normalizePerson(person).includes(
      normalizePerson(commandResult?.counterparty || "")
    );
  });

  const matchingDebts = debts.filter((debt) => {
    const person = debt.otherUser || debt.counterparty || "";
    return normalizePerson(person).includes(
      normalizePerson(commandResult?.counterparty || "")
    );
  });

  async function handleConfirm() {
    if (!commandResult || isProcessing) return;

    setIsProcessing(true);
    setError("");

    try {
      let result;

      if (commandResult.type === "repayment") {
        if (!selectedDebtId) {
          throw new Error("Please select a debt first.");
        }

        result = await createRepayment({
          debtId: selectedDebtId,
          amountPaise: toPaise(commandResult.amount),
          requestId
        });
      } else {
        if (!selectedConnectionId) {
          throw new Error("Please select a connected person.");
        }

        result = await createConnectedDebt({
          connectionId: selectedConnectionId,
          amountPaise: toPaise(commandResult.amount),
          description: commandResult.description || "",
          direction: commandResult.direction,
          requestId
        });
      }

      setTransactionResult(result);
      setPhase("success");
      await loadDebts();
      speak("Your transaction has been saved.");
    } catch (err) {
      setError(err.message);
      setPhase("error");
    } finally {
      setIsProcessing(false);
    }
  }

  function handleNewCommand() {
    setCommandText("");
    setCorrectionText("");
    setCommandResult(null);
    setTransactionResult(null);
    setSelectedConnectionId("");
    setSelectedDebtId("");
    setError("");
    setPhase("idle");
    setView("assistant");
  }

  /* -------------------- TOTALS -------------------- */

  const confirmedDebts = debts.filter(
    (debt) => debt.status === "confirmed" || debt.status === "accepted"
  );

  const totalBorrowed = confirmedDebts
    .filter((debt) => debt.direction === "borrowed")
    .reduce((sum, debt) => sum + Number(debt.principalPaise || 0), 0);

  const totalLent = confirmedDebts
    .filter((debt) => debt.direction === "lent")
    .reduce((sum, debt) => sum + Number(debt.principalPaise || 0), 0);

  const pendingIncomingDebts = debts.filter(
    (debt) => debt.status === "pending" && debt.direction === "borrowed"
  );

  const filteredCustomers = customers.filter((customer) =>
    normalizePerson(customer.name || customer.customerName).includes(
      normalizePerson(customerSearch)
    )
  );

  /* -------------------- HEADER -------------------- */

  function Header() {
    return (
      <header className="assistant-header">
        <button
          className="header-profile"
          type="button"
          aria-label="Profile"
          onClick={() => setMoreOpen((previous) => !previous)}
        >
          <Icon name="profile" size={21} />
        </button>

        <button
          className="header-connect"
          type="button"
          aria-label="Connections"
          onClick={() => navigateTo("people")}
        >
          <Icon name="connect" size={21} />
        </button>
      </header>
    );
  }

  /* -------------------- BOTTOM NAVIGATION -------------------- */

  function BottomNavigation() {
    const items = [
      { page: "home", label: "Home", icon: "home" },
      { page: "people", label: "People", icon: "people" },
      { page: "more", label: "More", icon: "more" }
    ];

    return (
      <nav className="bottom-navigation">
        {items.map((item) => (
          <button
            key={item.page}
            type="button"
            className={`bottom-nav-item ${
              view === item.page || (item.page === "more" && moreOpen)
                ? "active"
                : ""
            }`}
            onClick={() => {
              if (item.page === "more") {
                setMoreOpen((previous) => !previous);
                return;
              }

              navigateTo(item.page);
            }}
          >
            <span className="bottom-nav-icon">
              <Icon name={item.icon} size={22} />
            </span>
            <span>{item.label}</span>
          </button>
        ))}
      </nav>
    );
  }

  /* -------------------- MORE MENU -------------------- */

  function MoreMenu() {
    if (!moreOpen) return null;

    return (
      <div className="more-menu">
        <button onClick={() => navigateTo("borrowed")}>
          <Icon name="rupee" /> Borrowed
        </button>

        <button onClick={() => navigateTo("lent")}>
          <Icon name="rupee" /> Lent
        </button>

        <button onClick={() => navigateTo("customers")}>
          <Icon name="people" /> Customer Khata
        </button>

        <button onClick={() => navigateTo("assistant")}>
          <Icon name="mic" /> Dukaan AI
        </button>

        {authStatus === "user" ? (
          <button onClick={handleLogout}>
            <Icon name="logout" /> Logout
          </button>
        ) : (
          <button onClick={() => openAuth("login")}>
            <Icon name="profile" /> Login
          </button>
        )}
      </div>
    );
  }

  /* -------------------- HOME PAGE -------------------- */

  function HomePage() {
    const recentActivity = [...confirmedDebts]
      .sort(
        (a, b) =>
          new Date(b.createdAt || 0) - new Date(a.createdAt || 0)
      )
      .slice(0, 4);

    function openHomeAssistant() {
      if (authStatus !== "user") {
        openAuth("login");
        return;
      }

      homeMicPendingRef.current = true;
      navigateTo("assistant");
    }

    return (
      <main className="dashboard-main home-dashboard">
        <section className="home-ai-section">
          <button
            className="home-ai-orb"
            type="button"
            aria-label="Start voice assistant"
            onClick={openHomeAssistant}
          >
            <span className="home-ai-orb-inner">
              <Icon name="mic" size={37} />
            </span>
          </button>
        </section>

        <section className="home-money-section">
          <div className="home-section-heading">
            <h2>Money Overview</h2>

            <button
              type="button"
              aria-label="Refresh"
              onClick={loadDebts}
            >
              <Icon name="refresh" size={18} />
            </button>
          </div>

          <div className="home-money-grid">
            <button
              className="home-money-card borrowed"
              type="button"
              onClick={() => navigateTo("borrowed")}
            >
              <span className="money-card-top">
                <span className="money-card-icon">↓</span>
                <span className="money-card-arrow">
                  <Icon name="arrow" size={17} />
                </span>
              </span>

              <span className="money-card-label">Borrowed</span>

              <strong>
                ₹{debtLoading ? "..." : formatMoney(totalBorrowed / 100)}
              </strong>

              <small>You need to pay</small>
            </button>

            <button
              className="home-money-card lent"
              type="button"
              onClick={() => navigateTo("lent")}
            >
              <span className="money-card-top">
                <span className="money-card-icon">↑</span>
                <span className="money-card-arrow">
                  <Icon name="arrow" size={17} />
                </span>
              </span>

              <span className="money-card-label">Lent</span>

              <strong>
                ₹{debtLoading ? "..." : formatMoney(totalLent / 100)}
              </strong>

              <small>Others need to pay</small>
            </button>
          </div>

          {debtError && (
            <p className="assistant-error">{debtError}</p>
          )}
        </section>

        <section className="home-activity-section">
          <div className="home-section-heading">
            <h2>Recent Activity</h2>

            <button
              type="button"
              onClick={() => navigateTo("borrowed")}
            >
              View all
            </button>
          </div>

          {debtLoading ? (
            <div className="home-activity-empty">Loading activity...</div>
          ) : recentActivity.length === 0 ? (
            <div className="home-activity-empty">
              Your recent transactions will appear here.
            </div>
          ) : (
            <div className="home-activity-list">
              {recentActivity.map((debt) => (
                <article className="home-activity-item" key={debt.id}>
                  <span
                    className={`activity-icon ${
                      debt.direction === "borrowed"
                        ? "activity-down"
                        : "activity-up"
                    }`}
                  >
                    {debt.direction === "borrowed" ? "↓" : "↑"}
                  </span>

                  <div className="activity-details">
                    <strong>{debt.otherUser || debt.counterparty || "Contact"}</strong>

                    <small>
                      {debt.direction === "borrowed" ? "Borrowed" : "Lent"}
                      {" · "}
                      {formatDate(debt.createdAt)}
                    </small>
                  </div>

                  <strong className="activity-amount">
                    ₹{formatMoney(Number(debt.principalPaise || 0) / 100)}
                  </strong>
                </article>
              ))}
            </div>
          )}
        </section>
      </main>
    );
  }

  /* -------------------- PEOPLE PAGE -------------------- */

  function PeoplePage() {
    return (
      <main className="connections-page">
        <h1>People</h1>

        <form className="connection-form" onSubmit={sendConnectionRequest}>
          <input
            type="email"
            placeholder="Enter person's email"
            value={connectionEmail}
            onChange={(event) => setConnectionEmail(event.target.value)}
          />

          <button type="submit" disabled={connectionActionId === "new"}>
            {connectionActionId === "new" ? "Sending..." : "Connect"}
          </button>
        </form>

        {connectionError && (
          <p className="assistant-error">{connectionError}</p>
        )}

        {connectionMessage && (
          <p className="success-message">{connectionMessage}</p>
        )}

        {connectionLoading ? (
          <p>Loading people...</p>
        ) : (
          <>
            {incomingConnections.length > 0 && (
              <section className="people-section">
                <h2>Requests received</h2>

                {incomingConnections.map((connection) => (
                  <article className="connection-card" key={connection.id}>
                    <strong>
                      {connection.otherUser || connection.email || "Person"}
                    </strong>

                    <div className="connection-actions">
                      <button
                        onClick={() => respondToConnection(connection.id, "accept")}
                        disabled={connectionActionId === connection.id}
                      >
                        Accept
                      </button>

                      <button
                        onClick={() => respondToConnection(connection.id, "reject")}
                        disabled={connectionActionId === connection.id}
                      >
                        Decline
                      </button>
                    </div>
                  </article>
                ))}
              </section>
            )}

            <section className="people-section">
              <h2>Connected people</h2>

              {acceptedConnections.length === 0 ? (
                <div className="home-activity-empty">
                  Your connections will appear here.
                </div>
              ) : (
                acceptedConnections.map((connection) => (
                  <article className="connection-card" key={connection.id}>
                    <strong>
                      {connection.otherUser || connection.email || "Person"}
                    </strong>
                    <span className="connection-status">Connected</span>
                  </article>
                ))
              )}
            </section>

            {outgoingConnections.length > 0 && (
              <section className="people-section">
                <h2>Sent requests</h2>

                {outgoingConnections.map((connection) => (
                  <article className="connection-card" key={connection.id}>
                    <strong>
                      {connection.otherUser || connection.email || "Person"}
                    </strong>
                    <span className="connection-status">Pending</span>
                  </article>
                ))}
              </section>
            )}
          </>
        )}
      </main>
    );
  }

  /* -------------------- DEBT PAGE -------------------- */

  function DebtPage({ type }) {
    const items = debts.filter(
      (debt) => debt.direction === type
    );

    return (
      <main className="debt-page">
        <button
          className="back-button"
          onClick={() => navigateTo("home")}
          type="button"
        >
          <Icon name="back" size={18} /> Back
        </button>

        <h1>{type === "borrowed" ? "Borrowed" : "Lent"}</h1>

        <div className="debt-total-card">
          <span>Total {type === "borrowed" ? "Borrowed" : "Lent"}</span>
          <strong>
            ₹
            {formatMoney(
              (type === "borrowed" ? totalBorrowed : totalLent) / 100
            )}
          </strong>
        </div>

        {debtError && <p className="assistant-error">{debtError}</p>}
        {debtMessage && <p className="success-message">{debtMessage}</p>}

        {debtLoading ? (
          <p>Loading transactions...</p>
        ) : items.length === 0 ? (
          <div className="home-activity-empty">
            No {type} transactions yet.
          </div>
        ) : (
          items.map((debt) => (
            <article className="debt-card" key={debt.id}>
              <div className="debt-card-heading">
                <strong>{debt.otherUser || debt.counterparty || "Contact"}</strong>
                <strong>
                  ₹{formatMoney(Number(debt.principalPaise || 0) / 100)}
                </strong>
              </div>

              <p>{debt.description || "Transaction"}</p>
              <small>
                {formatDate(debt.createdAt)} · {debt.status}
              </small>

              {debt.status === "pending" && (
                <div className="debt-actions">
                  <button
                    onClick={() => respondToDebt(debt.id, "accept")}
                    disabled={debtActionId === debt.id}
                  >
                    Accept
                  </button>

                  <button
                    onClick={() => respondToDebt(debt.id, "reject")}
                    disabled={debtActionId === debt.id}
                  >
                    Decline
                  </button>
                </div>
              )}

              <button
                className="text-action"
                onClick={() => loadRepayments(debt.id)}
              >
                View repayments
              </button>

              {selectedDebtId === debt.id && (
                <div className="repayment-list">
                  {(repaymentsByDebt[debt.id] || []).map((repayment) => (
                    <div className="repayment-row" key={repayment.id}>
                      <span>
                        ₹{formatMoney(Number(repayment.amountPaise || 0) / 100)}
                      </span>

                      <span>{repayment.status}</span>

                      {repayment.status === "pending" && (
                        <>
                          <button
                            onClick={() => respondToRepayment(repayment.id, "accept")}
                            disabled={repaymentLoadingId === repayment.id}
                          >
                            Accept
                          </button>

                          <button
                            onClick={() => respondToRepayment(repayment.id, "reject")}
                            disabled={repaymentLoadingId === repayment.id}
                          >
                            Reject
                          </button>
                        </>
                      )}
                    </div>
                  ))}

                  {(repaymentsByDebt[debt.id] || []).length === 0 && (
                    <small>No repayments yet.</small>
                  )}
                </div>
              )}
            </article>
          ))
        )}
      </main>
    );
  }

  /* -------------------- CUSTOMER PAGE -------------------- */

  function CustomersPage() {
    if (selectedLedger) {
      const ledger = selectedLedger.ledger;

      return (
        <main className="customers-page">
          <button className="back-button" onClick={backToCustomers}>
            <Icon name="back" size={18} /> Customers
          </button>

          <h1>{selectedLedger.name || selectedLedger.customerName}</h1>

          {ledgerLoading ? (
            <p>Loading ledger...</p>
          ) : ledgerError ? (
            <p className="assistant-error">{ledgerError}</p>
          ) : (
            <div className="ledger-card">
              {Array.isArray(ledger) && ledger.length > 0 ? (
                ledger.map((entry) => (
                  <div className="ledger-row" key={entry.id}>
                    <div>
                      <strong>{entry.description || entry.type || "Entry"}</strong>
                      <small>{formatDate(entry.createdAt)}</small>
                    </div>
                    <strong>
                      ₹{formatMoney(Number(entry.amountPaise || entry.amount || 0) / 100)}
                    </strong>
                  </div>
                ))
              ) : (
                <p>No ledger entries found.</p>
              )}
            </div>
          )}
        </main>
      );
    }

    return (
      <main className="customers-page">
        <h1>Customer Khata</h1>

        <div className="customer-search">
          <Icon name="search" size={19} />
          <input
            placeholder="Search customers"
            value={customerSearch}
            onChange={(event) => setCustomerSearch(event.target.value)}
          />
        </div>

        {ledgerError && <p className="assistant-error">{ledgerError}</p>}

        {ledgerLoading ? (
          <p>Loading customers...</p>
        ) : filteredCustomers.length === 0 ? (
          <div className="home-activity-empty">
            No customers found.
          </div>
        ) : (
          filteredCustomers.map((customer) => (
            <button
              className="customer-card"
              key={customer.id}
              onClick={() => openLedger(customer)}
            >
              <span className="customer-avatar">
                {(customer.name || customer.customerName || "C")
                  .charAt(0)
                  .toUpperCase()}
              </span>

              <span className="customer-name">
                {customer.name || customer.customerName}
              </span>

              <Icon name="arrow" size={18} />
            </button>
          ))
        )}
      </main>
    );
  }

  /* -------------------- ASSISTANT PAGE -------------------- */

  function AssistantPage() {
    return (
      <main className="assistant-page">
        <div className={`assistant-mic-wrap ${phase === "listening" ? "is-listening" : ""}`}>
          <button
            className="assistant-mic-button"
            type="button"
            onClick={startListening}
            disabled={isProcessing || phase === "listening"}
            aria-label="Start listening"
          >
            <Icon name="mic" size={38} />
          </button>
        </div>

        {phase === "listening" && (
          <p className="assistant-status">Listening...</p>
        )}

        {isProcessing && (
          <p className="assistant-status">Processing...</p>
        )}

        {error && <p className="assistant-error">{error}</p>}

        {phase === "success" && (
          <div className="assistant-card">
            <div className="success-icon">
              <Icon name="check" size={26} />
            </div>

            <h2>Transaction saved</h2>

            <button onClick={handleNewCommand}>
              New transaction
            </button>
          </div>
        )}

        {phase === "confirm" && commandResult && (
          <div className="assistant-card">
            <h2>Confirm transaction</h2>

            <div className="confirmation-row">
              <span>Command</span>
              <strong>{commandText}</strong>
            </div>

            {commandResult.counterparty && (
              <div className="confirmation-row">
                <span>Person</span>
                <strong>{commandResult.counterparty}</strong>
              </div>
            )}

            <div className="confirmation-row">
              <span>Amount</span>
              <strong>₹{formatMoney(commandResult.amount)}</strong>
            </div>

            {commandResult.type === "repayment" ? (
              <select
                value={selectedDebtId}
                onChange={(event) => setSelectedDebtId(event.target.value)}
              >
                <option value="">Select debt</option>
                {matchingDebts.map((debt) => (
                  <option key={debt.id} value={debt.id}>
                    {debt.otherUser || debt.counterparty} — ₹
                    {formatMoney(Number(debt.principalPaise || 0) / 100)}
                  </option>
                ))}
              </select>
            ) : (
              <select
                value={selectedConnectionId}
                onChange={(event) => setSelectedConnectionId(event.target.value)}
              >
                <option value="">Select connected person</option>
                {matchedConnections.map((connection) => (
                  <option key={connection.id} value={connection.id}>
                    {connection.otherUser || connection.email}
                  </option>
                ))}
              </select>
            )}

            <div className="confirmation-actions">
              <button onClick={handleConfirm} disabled={isProcessing}>
                {isProcessing ? "Saving..." : "Confirm"}
              </button>

              <button
                className="secondary-button"
                onClick={() => setPhase("idle")}
              >
                Cancel
              </button>
            </div>

            <form onSubmit={handleTextCorrection}>
              <input
                placeholder="Correct the details"
                value={correctionText}
                onChange={(event) => setCorrectionText(event.target.value)}
              />
              <button type="submit">Update</button>
            </form>
          </div>
        )}

        {phase !== "confirm" && phase !== "success" && (
          <form className="assistant-command-form" onSubmit={handleTextCommand}>
            <input
              value={commandText}
              onChange={(event) => setCommandText(event.target.value)}
              placeholder="Type your command..."
            />

            <button type="submit" disabled={isProcessing}>
              Send
            </button>
          </form>
        )}
      </main>
    );
  }

  /* -------------------- AUTH PAGE -------------------- */

  function AuthPage() {
    return (
      <main className="auth-page">
        <div className="auth-card">
          <h1>{authMode === "signup" ? "Create account" : "Welcome back"}</h1>

          <form onSubmit={handleAuthSubmit}>
            <input
              type="email"
              placeholder="Email address"
              value={authEmail}
              onChange={(event) => setAuthEmail(event.target.value)}
              required
            />

            <input
              type="password"
              placeholder="Password"
              value={authPassword}
              onChange={(event) => setAuthPassword(event.target.value)}
              required
            />

            {authMode === "signup" && (
              <input
                type="password"
                placeholder="Confirm password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                required
              />
            )}

            {authError && <p className="assistant-error">{authError}</p>}

            <button type="submit" disabled={authLoading}>
              {authLoading
                ? "Please wait..."
                : authMode === "signup"
                  ? "Create account"
                  : "Login"}
            </button>
          </form>

          <button
            className="text-action"
            onClick={() => {
              setAuthMode(authMode === "login" ? "signup" : "login");
              setAuthError("");
            }}
          >
            {authMode === "login"
              ? "Create a new account"
              : "Already have an account? Login"}
          </button>

          <button className="text-action" onClick={continueAsGuest}>
            Continue as guest
          </button>
        </div>
      </main>
    );
  }

  /* -------------------- MAIN RENDER -------------------- */

  if (authStatus === "loading") {
    return (
      <main className="assistant-app loading-screen">
        <div className="loading-indicator" />
      </main>
    );
  }

  if (view === "auth") {
    return (
      <main className="assistant-app">
        <Header />
        <AuthPage />
      </main>
    );
  }

  return (
    <main className="assistant-app">
      <Header />
      <MoreMenu />

      {view === "home" && <HomePage />}
      {view === "assistant" && <AssistantPage />}
      {view === "people" && <PeoplePage />}
      {view === "borrowed" && <DebtPage type="borrowed" />}
      {view === "lent" && <DebtPage type="lent" />}
      {view === "customers" && <CustomersPage />}

      <BottomNavigation />
    </main>
  );
}
