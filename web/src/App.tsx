import { useCallback, useEffect, useMemo, useState } from "react";

const ZONE_TITLE_KEY = "newcontrol.v1.zoneTitles";

/** Footer tab icons by `viewId` from config; fallbacks for extra zones */
const ZONE_TAB_ICON_BY_VIEW: Record<string, string> = {
  warning_lights: "fa-triangle-exclamation",
  additional_lights: "fa-lightbulb",
  living: "fa-ship",
  bedroom: "fa-bed",
};

const ZONE_TAB_ICON_FALLBACK = [
  "fa-traffic-light",
  "fa-truck",
  "fa-road",
  "fa-wrench",
  "fa-layer-group",
];

function zoneTabIcon(viewId: string, index: number): string {
  return ZONE_TAB_ICON_BY_VIEW[viewId] ?? ZONE_TAB_ICON_FALLBACK[index % ZONE_TAB_ICON_FALLBACK.length];
}
const RELAY_ICONS = [
  "fa-lightbulb",
  "fa-bolt",
  "fa-fan",
  "fa-plug",
  "fa-tower-broadcast",
  "fa-water",
  "fa-anchor",
  "fa-wind",
];

type AppConfig = {
  schemaVersion: number;
  profileLabel: string;
  outputs: Array<{
    id: string;
    label: string;
    viewId: string;
    hardwareIndex: number;
  }>;
  views: Array<{ id: string; title: string; order: number }>;
};

type PageKey = "overview" | "settings" | string;

const apiBase = "";

function loadZoneTitleOverrides(): Record<string, string> {
  try {
    const raw = localStorage.getItem(ZONE_TITLE_KEY);
    if (!raw) return {};
    const j = JSON.parse(raw) as unknown;
    if (j && typeof j === "object" && !Array.isArray(j)) return j as Record<string, string>;
  } catch {
    /* ignore */
  }
  return {};
}

function saveZoneTitleOverrides(map: Record<string, string>) {
  localStorage.setItem(ZONE_TITLE_KEY, JSON.stringify(map));
}

function useClock() {
  const [tick, setTick] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setTick(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);
  return tick;
}

export function App() {
  const now = useClock();
  const [config, setConfig] = useState<AppConfig | null>(null);
  const [states, setStates] = useState<Record<string, boolean>>({});
  const [err, setErr] = useState<string | null>(null);
  const [activePage, setActivePage] = useState<PageKey>("overview");
  const [zoneTitles, setZoneTitles] = useState<Record<string, string>>(loadZoneTitleOverrides);
  const [zonesEditable, setZonesEditable] = useState(false);

  const load = useCallback(async () => {
    setErr(null);
    try {
      const r = await fetch(`${apiBase}/api/config`);
      if (!r.ok) throw new Error(`config ${r.status}`);
      const j = (await r.json()) as AppConfig;
      setConfig(j);
      const s = await fetch(`${apiBase}/api/state/outputs`);
      if (s.ok) {
        setStates((await s.json()) as Record<string, boolean>);
      }
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
    const host = window.location.host;
    const ws = new WebSocket(`${proto}//${host}/ws`);
    ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data as string) as {
          type: string;
          states?: Record<string, boolean>;
        };
        if (msg.type === "outputs" && msg.states) setStates(msg.states);
      } catch {
        /* ignore */
      }
    };
    return () => ws.close();
  }, []);

  const sortedViews = useMemo(() => {
    if (!config) return [];
    return [...config.views].sort((a, b) => a.order - b.order);
  }, [config]);

  const zoneLabel = useCallback(
    (viewId: string, fallback: string) => zoneTitles[viewId] ?? fallback,
    [zoneTitles]
  );

  const renameZone = (viewId: string, current: string) => {
    const next = window.prompt("Zone name", current);
    if (next === null) return;
    const t = next.trim();
    if (!t) return;
    setZoneTitles((prev) => {
      const merged = { ...prev, [viewId]: t };
      saveZoneTitleOverrides(merged);
      return merged;
    });
  };

  const relaysOnCount = useMemo(
    () => Object.values(states).filter(Boolean).length,
    [states]
  );

  const totalOutputs = config?.outputs.length ?? 0;

  const toggle = async (id: string, on: boolean) => {
    await fetch(`${apiBase}/api/outputs/${id}/set`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ on }),
    });
    void load();
  };

  const allOff = async () => {
    const ok = window.confirm("Turn off all channels?");
    if (!ok) return;
    await fetch(`${apiBase}/api/outputs/all-off`, { method: "POST" });
    void load();
  };

  const dateStr = now.toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
  const timeStr = now.toLocaleTimeString(undefined, {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });

  if (err) {
    return (
      <div className="state-screen">
        <p>
          Control service unreachable
          <br />
          <span style={{ opacity: 0.75 }}>{err}</span>
        </p>
        <button type="button" onClick={() => void load()}>
          Retry
        </button>
      </div>
    );
  }

  if (!config) {
    return (
      <div className="state-screen">
        <p>Loading panel…</p>
      </div>
    );
  }

  const activeView =
    activePage !== "overview" && activePage !== "settings"
      ? sortedViews.find((v) => v.id === activePage)
      : undefined;
  const outs =
    activeView && activePage !== "overview" && activePage !== "settings"
      ? config.outputs.filter((o) => o.viewId === activeView.id)
      : [];

  return (
    <>
      <header className="header">
        <div className="logo-left">
          <div className="header-relay-count">
            <div className="header-relay-count-value">{relaysOnCount}</div>
            <div className="header-relay-count-label">Relays on</div>
          </div>
        </div>

        <div className="header-logo-slot" aria-label="Brand logo">
          <div className="header-logo-slot__flanks">
            <div className="header-info header-info--flank header-info--flank-left">
              <div className="header-info-label">Date</div>
              <div className="header-info-value">{dateStr}</div>
            </div>
            <div className="header-logo-slot__column">
              <div className="header-logo-slot__brand">
                <span className="header-logo-slot__img-frame">
                  <img className="header-logo-slot__img" src="/JR.png" alt="JR" />
                </span>
              </div>
            </div>
            <div className="header-info header-info--flank header-info--flank-right">
              <div className="header-info-label">Time</div>
              <div className="header-info-value">{timeStr}</div>
            </div>
          </div>
        </div>

        <div className="logo-right">
          <div className="connection-status">
            <div className="connection-dot" aria-hidden />
            <span>System online</span>
          </div>
          <div className="logo-right-row">
            <button
              type="button"
              className={`header-icon-btn ${zonesEditable ? "header-icon-btn--active" : ""}`}
              title={zonesEditable ? "Done renaming zones" : "Rename zones"}
              aria-pressed={zonesEditable}
              onClick={() => setZonesEditable((z) => !z)}
            >
              <i className="fas fa-pen" aria-hidden />
            </button>
            <button type="button" className="header-alloff-btn" title="Turn off all relays" onClick={() => void allOff()}>
              <i className="fas fa-power-off" aria-hidden />
              <span>All off</span>
            </button>
          </div>
        </div>
      </header>

      <main className="main-content">
        {activePage === "overview" && (
          <div className="page-panel">
            <div className="overview-system-status">
              <div className="overview-stat-card">
                <div className="overview-stat-icon">
                  <i className="fas fa-power-off" aria-hidden />
                </div>
                <div>
                  <div className="overview-stat-label">Active relays</div>
                  <div className="overview-stat-value">{relaysOnCount}</div>
                </div>
              </div>
              <div className="overview-stat-card">
                <div className="overview-stat-icon">
                  <i className="fas fa-plug" aria-hidden />
                </div>
                <div>
                  <div className="overview-stat-label">Total channels</div>
                  <div className="overview-stat-value">{totalOutputs}</div>
                </div>
              </div>
              <div className="overview-stat-card">
                <div className="overview-stat-icon">
                  <i className="fas fa-network-wired" aria-hidden />
                </div>
                <div>
                  <div className="overview-stat-label">Status</div>
                  <div className="overview-stat-value" style={{ fontSize: 18, color: "var(--success)" }}>
                    Online
                  </div>
                </div>
              </div>
            </div>
            <div className="overview-placeholder">
              <strong>{config.profileLabel}</strong>
              <p style={{ marginTop: 10 }}>
                Overview — vehicle lighting zones (warning / additional). Use the footer tabs to open a zone and control
                outputs.
              </p>
            </div>
          </div>
        )}

        {activePage === "settings" && (
          <div className="page-panel">
            <div className="settings-panel">
              <h2>Settings</h2>
              <p style={{ color: "var(--text-secondary)", marginBottom: 12 }}>
                Network, hardware, profiles, and automations will be configured here. This page is allowed to scroll on
                the final kiosk.
              </p>
              <p style={{ color: "var(--text-secondary)", fontSize: 14 }}>
                <i className="fas fa-pen" style={{ marginRight: 8, color: "var(--accent-primary)" }} aria-hidden />
                Tap the pen in the header to rename zone tabs; names are stored in this browser until the control service
                persists them.
              </p>
            </div>
          </div>
        )}

        {activeView && activePage !== "overview" && activePage !== "settings" && (
          <div className="page-panel">
            {outs.length === 0 ? (
              <div className="empty-zone">No channels in this zone yet.</div>
            ) : (
              <div className="relay-grid">
                {outs.map((o, idx) => {
                  const on = states[o.id] ?? false;
                  const icon = RELAY_ICONS[idx % RELAY_ICONS.length];
                  return (
                    <div key={o.id} className={`relay-card ${on ? "relay-card--on" : ""}`}>
                      <div className="relay-card-top">
                        <div className="relay-icon">
                          <i className={`fas ${icon}`} aria-hidden />
                        </div>
                      </div>
                      <button
                        type="button"
                        className={`relay-toggle ${on ? "relay-toggle--on" : ""}`}
                        onClick={() => void toggle(o.id, !on)}
                      >
                        <i className="fas fa-power-off" aria-hidden />
                        <span>{o.label}</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </main>

      <nav className="navigation" aria-label="Primary">
        <button
          type="button"
          className={`nav-tab ${activePage === "overview" ? "active" : ""}`}
          onClick={() => setActivePage("overview")}
        >
          <i className="fas fa-home" aria-hidden />
          <span>Overview</span>
        </button>
        {sortedViews.map((v, i) => {
          const label = zoneLabel(v.id, v.title);
          const icon = zoneTabIcon(v.id, i);
          return (
            <div key={v.id} className="nav-tab-wrap">
              {zonesEditable && (
                <button
                  type="button"
                  className="nav-tab__rename"
                  title="Rename zone"
                  aria-label={`Rename ${label}`}
                  onClick={() => renameZone(v.id, label)}
                >
                  <i className="fas fa-pen" aria-hidden />
                </button>
              )}
              <button
                type="button"
                className={`nav-tab ${activePage === v.id ? "active" : ""}`}
                onClick={() => setActivePage(v.id)}
              >
                <i className={`fas ${icon}`} aria-hidden />
                <span>{label}</span>
              </button>
            </div>
          );
        })}
        <button
          type="button"
          className={`nav-tab ${activePage === "settings" ? "active" : ""}`}
          onClick={() => setActivePage("settings")}
        >
          <i className="fas fa-gear" aria-hidden />
          <span>Settings</span>
        </button>
      </nav>
    </>
  );
}
