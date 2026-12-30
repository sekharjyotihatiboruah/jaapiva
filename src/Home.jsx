import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { playSound, unlockSounds } from "./lib/sounds.js";
import { supabase } from "./lib/supabase.js";
import PostRide from "./PostRide.jsx";
import ModeSelect from "./ModeSelect.jsx";
import OngoingHero from "./Ongoing.jsx";
import MyRides from "./MyRides.jsx";
import MyTrips from "./MyTrips.jsx";
import FindRide from "./FindRide.jsx";
import HelpCentre from "./HelpCentre.jsx";
import HostRideReminder from "./HostRideReminder.jsx";
import { listenForPushOpen, refreshDevicePush } from "./lib/devicePush.js";
import { useHostReminder } from "./lib/hostReminder.js";
import Help from "./Help.jsx";
import Privacy from "./Privacy.jsx";
import Admin from "./Admin.jsx";
import Profile from "./Profile.jsx";
import PlatformFees, { FeePauseNotice } from "./PlatformFees.jsx";
import Sheet from "./Sheet.jsx";
import SwipePages from "./Swipe.jsx";
import RideDetails from "./RideDetails.jsx";
import PublicProfile from "./PublicProfile.jsx";
import VerificationCentre from "./Verification.jsx";
import SafetyCentre from "./Safety.jsx";
import { Bell, NotificationCard, NotificationCenter } from "./Notifications.jsx";
import { Avatar, Hero, Icon, Wordmark } from "./lib/ui.jsx";
import { useActiveRide, useNotifications } from "./lib/notify.js";
import { useConfirm } from "./lib/confirm.jsx";

const helpSeen = () => { try { return !!localStorage.getItem("lr_help_seen"); } catch { return false; } };
const initialRoute = { mode: null, tab: null, view: null, details: null, profileId: null };
const rememberHelp = () => { try { localStorage.setItem("lr_help_seen", "1"); } catch { /* storage unavailable */ } };

function useHomeNavigation(onRestore) {
  const [route, setRoute] = useState(initialRoute);
  const current = useRef(initialRoute);
  const backPending = useRef(false);
  const [historyKey] = useState(() => `home-${Date.now()}-${Math.random()}`);

  useLayoutEffect(() => {
    window.history.replaceState({ ...window.history.state, jaapivaHome: { key: historyKey, route: current.current } }, "");
    const restore = (event) => {
      backPending.current = false;
      const entry = event.state?.jaapivaHome;
      if (entry?.key !== historyKey) return;
      const next = entry.route;
      const previous = current.current;
      current.current = next;
      if (previous.view === "help" && next.view !== "help" && next.view !== "privacy") rememberHelp();
      onRestore();
      setRoute(next);
    };
    window.addEventListener("popstate", restore);
    return () => window.removeEventListener("popstate", restore);
  }, [historyKey, onRestore]);

  function navigate(changes) {
    if (backPending.current) return;
    const previous = current.current;
    if (Object.keys(changes).every((key) => changes[key] === previous[key])) return;
    const next = { ...previous, ...changes };
    window.history.pushState({ ...window.history.state, jaapivaHome: { key: historyKey, route: next } }, "");
    current.current = next;
    setRoute(next);
  }

  function back() {
    // Sheets call onClose after their exit animation. Ignore it if Back already moved the app.
    if (current.current !== route || backPending.current || !Object.values(route).some(Boolean)) return;
    backPending.current = true;
    window.history.back();
  }

  return { route, navigate, back };
}

export default function Home({ session }) {
  const uid = session.user.id;
  const [me, setMe] = useState(null);            // { name, avatar }
  const [susp, setSusp] = useState(false);
  const [places, setPlaces] = useState([]);
  const [corridors, setCorridors] = useState([]);
  const [isAdmin, setIsAdmin] = useState(false);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [dir, setDir] = useState(0);
  const restoreDirection = useCallback(() => { setDir(0); setNotice(""); }, []);
  const { route: { mode, tab, view, details, profileId, profileRide, profileImage }, navigate, back } = useHomeNavigation(restoreDirection);
  const [installEvt, setInstallEvt] = useState(null);
  const [version, setVersion] = useState(0);        // bumped whenever something changes, so open lists reload
  const [snack, setSnack] = useState("");
  const [finishing, setFinishing] = useState(false);
  const [reminderBusy, setReminderBusy] = useState(false);
  const headerRef = useRef(null);
  const [feeStatus, setFeeStatus] = useState(null);
  const confirm = useConfirm();
  const notif = useNotifications(uid);
  const [active, reloadActive] = useActiveRide(uid, notif.items[0]?.id);
  useEffect(() => {
    window.addEventListener("click", unlockSounds, true);
    window.addEventListener("keydown", unlockSounds, true);
    return () => {
      window.removeEventListener("click", unlockSounds, true);
      window.removeEventListener("keydown", unlockSounds, true);
    };
  }, []);
  useEffect(() => {
    if (!me || susp || me.name === "Neighbour") return;
    let disposed = false, cleanup;
    const open = () => { go("notifications"); notif.reload(); };
    if (new URLSearchParams(window.location.search).get("notifications") === "1") {
      const url = new URL(window.location.href);
      url.searchParams.delete("notifications");
      window.history.replaceState(window.history.state, "", url);
      open();
    }
    listenForPushOpen(open).then(fn => { if (disposed) fn(); else cleanup = fn; }).catch(() => {});
    refreshDevicePush().catch(() => {});
    return () => { disposed = true; cleanup?.(); };
  }, [uid, me?.name, susp]);
  const latest = notif.items[0]?.id;
  const reminder = useHostReminder(uid, version);
  useLayoutEffect(() => {
    const el = headerRef.current;
    if (!el) return;
    const update = () => el.closest(".shell")?.style.setProperty("--home-header-height", `${el.offsetHeight}px`);
    update();
    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(update) : null;
    observer?.observe(el);
    window.addEventListener("resize", update);
    return () => { observer?.disconnect(); window.removeEventListener("resize", update); };
  }, []);
  async function actReminder() {
    const ride = reminder.ride;
    if (!ride || reminderBusy || finishing) return;
    const finish = ride.status === "started";
    if (!finish && Date.parse(ride.departs_at) - Date.now() > 3 * 3600000) return;
    if (!finish) {
      openRide(ride.id);
      return;
    }
    const ok = await confirm({ title: "Finish this ride?", icon: "🏁", confirmLabel: "Finish ride",
      message: "Mark the journey completed and notify your Travellers. Only finish when safely parked at your destination." });
    if (!ok) return;
    setReminderBusy(true);
    try {
      const { error } = await supabase.rpc("finish_ride", { p_ride: ride.id });
      if (error) { flash(error.message); return; }
      reminder.clear();
      playSound("ride_finished");
      flash("Ride completed 🏁");
      refreshAll();
    } finally { setReminderBusy(false); }
  }
  useEffect(() => { setVersion((v) => v + 1); }, [latest]);

  function flash(text) { setSnack(text); setTimeout(() => setSnack((s) => (s === text ? "" : s)), 3200); }
  function refreshAll() { setVersion((v) => v + 1); notif.reload(); reloadActive(); reminder.load(); }
  const previousView = useRef(view);
  useEffect(() => {
    if (previousView.current === "fees" && view !== "fees") refreshAll();
    previousView.current = view;
  }, [view]);
  useEffect(() => {
    let mounted = true;
    const refreshFees = () => supabase.rpc("fee_my_overview").then(({ data }) => { if(mounted && data) setFeeStatus(data); });
    refreshFees();
    const timer = window.setInterval(refreshFees, 90000);
    return () => { mounted = false; window.clearInterval(timer); };
  }, [uid, version]);

  async function acceptReq(n) {
    const { error } = await supabase.rpc("accept_booking", { p_booking: n.booking_id });
    if (error) return error.message;
    playSound("request_accepted");
    await notif.markRead([n.id]); refreshAll(); flash("Request accepted");
    return null;
  }
  async function rejectReq(n) {
    const ok = await confirm({
      title: "Reject this request?", danger: true, icon: "✋", confirmLabel: "Reject request", cancelLabel: "Keep request",
      message: `${n.data?.actor_name ?? "The Traveller"} will be told their request was declined. This cannot be undone.`,
    });
    if (!ok) return null;
    const { error } = await supabase.rpc("reject_booking", { p_booking: n.booking_id });
    if (error) return error.message;
    await notif.markRead([n.id]); refreshAll(); flash("Request rejected");
    return null;
  }
  function viewRide(n) {
    notif.markRead([n.id]); notif.dismissPopup();
    if (n.type === "fee_review_reminder") { chooseMode("dost", "trips"); return; }
    if (n.ride_id) openRide(n.ride_id);
    else if (view === "notifications") back();
  }
  async function finishActive() {
    if (!active || finishing || reminderBusy) return;
    const ok = await confirm({
      title: "Are you sure you want to finish this ride?", icon: "🏁", confirmLabel: "Finish ride",
      message: "The journey will be marked as completed and your Travellers will be told. It stays in My rides.",
    });
    if (!ok) return;
    setFinishing(true);
    const { error } = await supabase.rpc("finish_ride", { p_ride: active.ride_id });
    setFinishing(false);
    if (error) return flash(error.message);
    reminder.clear();
    playSound("ride_finished");
    refreshAll(); flash("Ride completed 🏁");
  }

  useEffect(() => {
    supabase.from("profiles").select("display_name, avatar_url, is_suspended").eq("id", uid).single()
      .then(({ data, error }) => {
        if (error) return setError("Could not load your profile.");
        setMe({ name: data.display_name, avatar: data.avatar_url }); setSusp(data.is_suspended);
      });
    supabase.from("places").select("id, name, parent_id").eq("is_active", true).order("sort_order")
      .then(({ data }) => setPlaces(data ?? []));
    supabase.from("corridor_stops").select("corridor_id, place_id, seq").order("seq")
      .then(({ data }) => {
        const m = {};
        (data ?? []).forEach((s) => (m[s.corridor_id] ||= []).push(s.place_id));
        setCorridors(Object.values(m));
      });
    supabase.rpc("is_admin").then(({ data }) => setIsAdmin(data === true));
  }, [uid]);

  useEffect(() => {
    const h = (e) => { e.preventDefault(); setInstallEvt(e); };
    window.addEventListener("beforeinstallprompt", h);
    return () => window.removeEventListener("beforeinstallprompt", h);
  }, []);
  async function install() { installEvt.prompt(); await installEvt.userChoice; setInstallEvt(null); }

  function go(view) { navigate({ view, details: null, profileId: null }); }
  function openRide(details) { navigate({ view: null, details, profileId: null }); }
  function openProfile(profileId, profileRide = null) { navigate({ profileId, profileRide, profileImage: null }); }
  function closeHelp() { rememberHelp(); back(); }

  async function saveName(e) {
    e.preventDefault();
    const value = draft.trim();
    if (value.length < 2) return setError("Please enter at least 2 letters.");
    setBusy(true); setError("");
    const { error } = await supabase.from("profiles").update({ display_name: value }).eq("id", uid);
    setBusy(false);
    if (error) return setError("Could not save your name. Try again.");
    setMe({ ...me, name: value });
  }

  const needsName = me?.name === "Neighbour";
  const ready = me && !needsName && !susp;
  const tabs = mode === "host"
    ? [["mine", "My rides", "car"], ["post", "Post ride", "plus"]]
    : mode === "dost"
      ? [["find", "Find rides", "search"], ["trips", "My trips", "ticket"]]
      : [];
  if (mode && isAdmin) tabs.push(["admin", "Admin", "shield"]);
  const isHostMode = mode === "host";
  const navItems = isHostMode
    ? [...tabs.slice(0, 2), ["safety", "Safety Centre", "shieldcheck"], ...tabs.slice(2)]
    : tabs;
  const hostNavStyle = isHostMode ? {
    display: "grid",
    gridTemplateColumns: `repeat(${isAdmin ? 5 : 3}, minmax(0, 1fr))`,
  } : undefined;
  const idx = Math.max(0, tabs.findIndex((t) => t[0] === tab));
  const addingVehicle = ready && view === "addVehicle";
  const showPages = ready && mode && (!view || ["profile", "notifications", "fees", "support"].includes(view));
  const anySheet = !!view || !!details || !!profileId;

  function chooseMode(nextMode, target = null) {
    const nextTab = target || (nextMode === "host" ? "post" : "find");
    navigate({ mode: nextMode, tab: nextTab, view: null, details: null, profileId: null });
    setDir(0);
    setNotice("");
    if (!mode && !helpSeen()) go("help");
  }
  function changeTab(k) {
    const targetMode = ["post", "mine"].includes(k) ? "host"
      : ["find", "trips"].includes(k) ? "dost" : mode;
    if (targetMode !== mode) return chooseMode(targetMode, k);
    const ni = tabs.findIndex((t) => t[0] === k);
    if (ni < 0) return;
    setDir(Math.sign(ni - idx)); navigate({ tab: k }); setNotice("");
  }
  const isOngoingHost = active?.role === "host" && ["post", "mine"].includes(tab);
  const isOngoingDostTrip = ["passenger", "dost"].includes(active?.role) && tab === "trips";

  return (
    <>
      <main className={`shell home-shell${mode ? " mode-shell" : ""}`}>
        <div className="home-header" ref={headerRef}>
          <header className="topbar">
            <div className="brand"><Wordmark /></div>
            <div className="topbar-actions">
              <button className="topbar-icon" title="Help Centre" aria-label="Help Centre" onClick={() => go("support")}><Icon name="headset" size={23} /></button>
              {ready && <button className="topbar-icon wallet-icon" title="My Wallet" aria-label="My Wallet" onClick={() => go("fees")}><Icon name="wallet" size={23} /></button>}
              {ready && <Bell unread={notif.unread} onClick={() => go("notifications")} />}
              {ready && <button className="avbtn" aria-label="Your profile" onClick={() => go("profile")}><Avatar name={me.name} url={me.avatar} size={36} /></button>}
            </div>
          </header>
          {ready && reminder.ride && <HostRideReminder ride={reminder.ride} clock={reminder.clock} places={places} busy={reminderBusy || finishing} onAction={actReminder} onView={() => openRide(reminder.ride.id)} />}
        </div>
        {installEvt && <button className="link install-inline" onClick={install}>Install Jaapiva</button>}

        {!me && !error && <div className="skel" />}
        {error && <><p className="msg err" role="alert">{error}</p><button className="link" onClick={() => window.location.reload()}>Reload</button></>}
        {susp && <p className="msg err" role="alert">Your account is suspended. Please contact the Jaapiva team.</p>}

        {needsName && (
          <form className="card" onSubmit={saveName}>
            <h2>Welcome! 👋</h2>
            <label>What should neighbours call you?
              <input value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={60} autoFocus placeholder="Your name" />
            </label>
            <p className="hint">Hosts and Travellers see this name. Your phone number is not shown. You can add a photo later in your profile.</p>
            <button className="primary" disabled={busy}>{busy ? "Saving…" : "Continue"}</button>
          </form>
        )}

        {ready && !mode && !view && <ModeSelect name={me.name} onChoose={chooseMode} />}

        {ready && view === "help" && <Help onClose={closeHelp} onPrivacy={() => go("privacy")} />}
        {ready && view === "privacy" && <Privacy onClose={back} />}
        {ready && (view === "verification" || addingVehicle) && <VerificationCentre startAddingVehicle={addingVehicle} uid={uid} onBack={back} />}
        {ready && view === "safety" && <SafetyCentre onBack={back} />}

        {showPages && !anySheet && (
          <div className={`mode-current mode-current-${mode}`} aria-label={`${mode === "host" ? "Host, Driver" : "Traveller, Passenger"} mode`}>
            <span className="mode-current-symbol">{mode === "host"
              ? <><Icon name="motorcycle" size={20} /><Icon name="car" size={16} /></>
              : <Icon name="user" size={18} />}</span>
            <span className="mode-current-name"><strong>{mode === "host" ? "Host" : "Traveller"}</strong><small>{mode === "host" ? "Driver" : "Passenger"}</small></span>
            <span className="mode-current-hint">{mode === "host" ? "Share your journey" : "Go somewhere together"}</span>
          </div>
        )}

        {showPages && !anySheet && feeStatus?.enabled &&
          ((mode === "host" && feeStatus.host_blocked) || (mode === "dost" && feeStatus.dost_blocked)) &&
          <FeePauseNotice role={mode} balance={feeStatus[`${mode}_balance_paise`]} onOpen={() => go("fees")} />}

        {(showPages || addingVehicle) && (
          <div style={{ display: addingVehicle ? "none" : "contents" }}>
          <SwipePages key={mode} index={idx} count={tabs.length} disabled={anySheet}
            onChange={(i) => changeTab(tabs[i][0])}>
            <div key={tab} className={`page${dir > 0 ? " enter-right" : dir < 0 ? " enter-left" : ""}`}>
              {(isOngoingHost || isOngoingDostTrip) && <OngoingHero ride={active} onView={() => openRide(active.ride_id)}
                onFinish={finishActive} busy={finishing} />}
              {tab === "find" ? (
                <FindRide uid={uid} places={places} name={me.name} onPost={() => changeTab("post")} onOpenProfile={openProfile}
                  active={active} onViewActive={() => openRide(active.ride_id)} onFinishActive={finishActive} finishing={finishing}
                  feeBlocked={!!feeStatus?.dost_blocked} feeEnabled={!!feeStatus?.enabled}
                  feePaise={feeStatus?.dost_fee_paise || 200} onFees={() => go("fees")} />
              ) : tab === "post" ? (
                <>
                  {!isOngoingHost && <div className="herowrap">
                    <Hero title={<>Hi, {me.name.split(" ")[0] || "there"} <span className="wave">👋</span></>}
                      text="Where are you heading today?" />
                  </div>}
                  {feeStatus?.enabled && <p className="fee-post-note">Jaapiva Host platform fee: ₹{((feeStatus.host_fee_paise || 0)/100).toFixed(2)} per accepted seat when you start the ride.</p>}
                  {!feeStatus?.host_blocked && <PostRide addingVehicle={addingVehicle} onAddVehicle={() => go("addVehicle")} uid={uid} places={places} corridors={corridors} onVerify={() => go("verification")}
                    onPosted={() => { setNotice("🎉 Ride posted. Travellers can now find it."); setDir(1); navigate({ tab: "mine" }); }} />}
                  {feeStatus?.host_blocked && <p className="hint">You can still manage existing rides in My rides.</p>}
                </>
              ) : tab === "mine" ? (
                <MyRides onOpenProfile={openProfile} uid={uid} places={places} notice={notice} refreshKey={version} onOpenRide={openRide} onChanged={refreshAll} feeEnabled={!!feeStatus?.enabled} />
              ) : tab === "admin" ? (
                <Admin places={places} />
              ) : (
                <MyTrips onOpenProfile={openProfile} uid={uid} places={places} refreshKey={version} onOpenRide={openRide} onChanged={refreshAll} feeEnabled={!!feeStatus?.enabled} />
              )}
            </div>
          </SwipePages>
          </div>
        )}
      </main>

      {showPages && (
        <nav className="nav" aria-label="Main">
          <div className={isHostMode ? "navin host-nav" : "navin"} role="tablist" style={hostNavStyle}>
            {navItems.map(([k, label, icon], index) => {
              const opensSafety = k === "safety";
              const hostColumn = isAdmin && index === 0 ? "1 / 3" : index + (isAdmin ? 2 : 1);
              return (
                <button key={k} type="button" role={opensSafety ? undefined : "tab"}
                  aria-selected={opensSafety ? undefined : tab === k}
                  style={isHostMode ? { gridColumn: hostColumn, gridRow: 1, minWidth: 0 } : undefined}
                  onClick={opensSafety ? () => go("safety") : () => changeTab(k)}>
                  <Icon name={icon} /> {label}
                </button>
              );
            })}
          </div>
        </nav>
      )}

      {showPages && !anySheet && (
        <div className="mode-switch-wrap">
          <button type="button" className={`mode-switch mode-switch-${mode}`}
            aria-label={`Switch to ${mode === "host" ? "Traveller, Passenger" : "Host, Driver"} mode`}
            title={`Switch to ${mode === "host" ? "Traveller" : "Host"} mode`}
            onClick={() => chooseMode(mode === "host" ? "dost" : "host")}>
            {mode === "host" ? "Traveller" : "Host"}
          </button>
        </div>
      )}

      {ready && view === "profile" && (
        <Sheet fullScreen label="Your profile" onClose={back}>
          {(close) => (
            <Profile uid={uid} onChange={(c) => setMe({ ...me, ...c })} onHelp={() => go("help")} onPrivacy={() => go("privacy")}
              onVerification={() => go("verification")} onSafety={() => go("safety")} onClose={close} />
          )}
        </Sheet>
      )}

      {ready && view === "fees" && (
        <Sheet tall label="My Wallet" onClose={back}>
          {(close) => <PlatformFees onClose={close} onUpdated={setFeeStatus} />}
        </Sheet>
      )}

      {view === "support" && (
        <Sheet label="Help Centre" onClose={back}>
          {(close) => <HelpCentre onRules={ready ? () => go("help") : undefined} onClose={close} />}
        </Sheet>
      )}

      {ready && view === "notifications" && (
        <Sheet tall label="Notifications" onClose={back}>
          <NotificationCenter notif={notif} onAccept={acceptReq} onReject={rejectReq} onView={viewRide} />
        </Sheet>
      )}

      {ready && details && (
        <RideDetails key={details} rideId={details} refreshKey={version} uid={uid} meName={me.name} places={places} onClose={back} onChanged={refreshAll}
          onOpenProfile={openProfile} onSafety={() => go("safety")} />
      )}

      {ready && profileId && <PublicProfile key={profileId} userId={profileId} rideId={profileRide} image={profileImage} openImage={profileImage => navigate({ profileImage })} onClose={back} />}

      {ready && notif.popup && !view && !details && !profileId && (
        <div className="toast-wrap" role="status" aria-live="polite">
          <NotificationCard n={notif.popup} popup onAccept={acceptReq} onReject={rejectReq} onView={viewRide} onDismiss={notif.dismissPopup} />
        </div>
      )}

      {snack && <div className="snack" role="status">{snack}</div>}
    </>
  );
}
