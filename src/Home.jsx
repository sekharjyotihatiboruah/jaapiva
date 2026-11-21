import { useEffect, useState } from "react";
import { playSound, unlockSounds } from "./lib/sounds.js";
import { supabase } from "./lib/supabase.js";
import PostRide from "./PostRide.jsx";
import MyRides from "./MyRides.jsx";
import MyTrips from "./MyTrips.jsx";
import FindRide from "./FindRide.jsx";
import Help from "./Help.jsx";
import Privacy from "./Privacy.jsx";
import Admin from "./Admin.jsx";
import Profile from "./Profile.jsx";
import Sheet from "./Sheet.jsx";
import SwipePages from "./Swipe.jsx";
import RideDetails from "./RideDetails.jsx";
import PublicProfile from "./PublicProfile.jsx";
import VerificationCentre from "./Verification.jsx";
import SafetyCentre from "./Safety.jsx";
import { Bell, NotificationCard, NotificationCenter } from "./Notifications.jsx";
import { Avatar, Icon, Wordmark } from "./lib/ui.jsx";
import { useActiveRide, useNotifications } from "./lib/notify.js";
import { useConfirm } from "./lib/confirm.jsx";

const helpSeen = () => { try { return !!localStorage.getItem("lr_help_seen"); } catch { return false; } };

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
  const [tab, setTab] = useState("find");
  const [notice, setNotice] = useState("");
  const [dir, setDir] = useState(0);
  const [view, setView] = useState(helpSeen() ? null : "help");
  const [from, setFrom] = useState(null);
  const [installEvt, setInstallEvt] = useState(null);
  const [details, setDetails] = useState(null);     // id of the ride shown in the details sheet
  const [profileId, setProfileId] = useState(null); // another person's profile
  const [version, setVersion] = useState(0);        // bumped whenever something changes, so open lists reload
  const [snack, setSnack] = useState("");
  const [finishing, setFinishing] = useState(false);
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
  const latest = notif.items[0]?.id;
  useEffect(() => { setVersion((v) => v + 1); }, [latest]);

  function flash(text) { setSnack(text); setTimeout(() => setSnack((s) => (s === text ? "" : s)), 3200); }
  function refreshAll() { setVersion((v) => v + 1); notif.reload(); reloadActive(); }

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
      message: `${n.data?.actor_name ?? "The Dost"} will be told their request was declined. This cannot be undone.`,
    });
    if (!ok) return null;
    const { error } = await supabase.rpc("reject_booking", { p_booking: n.booking_id });
    if (error) return error.message;
    await notif.markRead([n.id]); refreshAll(); flash("Request rejected");
    return null;
  }
  function viewRide(n) {
    notif.markRead([n.id]); notif.dismissPopup();
    setView(null);
    if (n.ride_id) setDetails(n.ride_id);
  }
  async function finishActive() {
    const ok = await confirm({
      title: "Are you sure you want to finish this ride?", icon: "🏁", confirmLabel: "Finish ride",
      message: "The journey will be marked as completed and your Dosts will be told. It stays in My rides.",
    });
    if (!ok) return;
    setFinishing(true);
    const { error } = await supabase.rpc("finish_ride", { p_ride: active.ride_id });
    setFinishing(false);
    if (error) return flash(error.message);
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

  const go = (v) => { setFrom(view); setView(v); };
  const back = () => { setView(from === "privacy" ? null : from); setFrom(null); };
  function closeHelp() {
    try { localStorage.setItem("lr_help_seen", "1"); } catch { /* storage unavailable */ }
    setView(from === "profile" ? "profile" : null); setFrom(null);
  }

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
  const tabs = [
    ["find", "Find", "search"], ["post", "Post", "plus"], ["mine", "My rides", "car"], ["trips", "My trips", "ticket"],
    ...(isAdmin ? [["admin", "Admin", "shield"]] : []),
  ];
  const idx = Math.max(0, tabs.findIndex((t) => t[0] === tab));
  const showPages = ready && (!view || view === "profile" || view === "notifications");
  const anySheet = !!view || !!details || !!profileId;
  function changeTab(k) {
    const ni = tabs.findIndex((t) => t[0] === k);
    setDir(Math.sign(ni - idx)); setTab(k); setNotice("");
  }

  return (
    <>
      <main className="shell">
        <header className="topbar">
          <div className="brand"><Wordmark /></div>
          <span>
            {installEvt && <button className="link" onClick={install}>Install</button>}{" "}
            {ready && <Bell unread={notif.unread} onClick={() => go("notifications")} />}
            {me && <button className="avbtn" aria-label="Your profile" onClick={() => go("profile")}><Avatar name={me.name} url={me.avatar} size={42} /></button>}
          </span>
        </header>

        {!me && !error && <div className="skel" />}
        {error && <><p className="msg err" role="alert">{error}</p><button className="link" onClick={() => window.location.reload()}>Reload</button></>}
        {susp && <p className="msg err" role="alert">Your account is suspended. Please contact the Jaapiva team.</p>}

        {needsName && (
          <form className="card" onSubmit={saveName}>
            <h2>Welcome! 👋</h2>
            <label>What should neighbours call you?
              <input value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={60} autoFocus placeholder="Your name" />
            </label>
            <p className="hint">Hosts and Dosts see this name. Your phone number is not shown. You can add a photo later in your profile.</p>
            <button className="primary" disabled={busy}>{busy ? "Saving…" : "Continue"}</button>
          </form>
        )}

        {ready && view === "help" && <Help onClose={closeHelp} onPrivacy={() => go("privacy")} />}
        {ready && view === "privacy" && <Privacy onClose={back} />}
        {ready && view === "verification" && <VerificationCentre uid={uid} onBack={back} />}
        {ready && view === "safety" && <SafetyCentre onBack={back} />}

        {showPages && (
          <SwipePages index={idx} count={tabs.length} disabled={anySheet}
            onChange={(i) => { setDir(Math.sign(i - idx)); setTab(tabs[i][0]); setNotice(""); }}>
            <div key={tab} className={`page${dir > 0 ? " enter-right" : dir < 0 ? " enter-left" : ""}`}>
              {tab === "find" ? (
                <FindRide uid={uid} places={places} name={me.name} onPost={() => changeTab("post")} onOpenProfile={setProfileId}
                  active={active} onViewActive={() => setDetails(active.ride_id)} onFinishActive={finishActive} finishing={finishing} />
              ) : tab === "post" ? (
                <PostRide uid={uid} places={places} corridors={corridors} onVerify={() => go("verification")}
                  onPosted={() => { setNotice("🎉 Ride posted. Dosts can now find it."); setDir(1); setTab("mine"); }} />
              ) : tab === "mine" ? (
                <MyRides uid={uid} places={places} notice={notice} refreshKey={version} onOpenRide={setDetails} onChanged={refreshAll} />
              ) : tab === "admin" ? (
                <Admin />
              ) : (
                <MyTrips uid={uid} places={places} refreshKey={version} onOpenRide={setDetails} onChanged={refreshAll} />
              )}
            </div>
          </SwipePages>
        )}
      </main>

      {showPages && (
        <nav className="nav" aria-label="Main">
          <div className="navin" role="tablist">
            {tabs.map(([k, label, icon]) => (
              <button key={k} role="tab" aria-selected={tab === k} onClick={() => changeTab(k)}>
                <Icon name={icon} /> {label}
              </button>
            ))}
          </div>
        </nav>
      )}

      {ready && view === "profile" && (
        <Sheet label="Your profile" onClose={() => setView(null)}>
          {(close) => (
            <Profile uid={uid} onChange={(c) => setMe({ ...me, ...c })} onHelp={() => go("help")} onPrivacy={() => go("privacy")}
              onVerification={() => go("verification")} onSafety={() => go("safety")} onClose={close} />
          )}
        </Sheet>
      )}

      {ready && view === "notifications" && (
        <Sheet tall label="Notifications" onClose={() => setView(null)}>
          <NotificationCenter notif={notif} onAccept={acceptReq} onReject={rejectReq} onView={viewRide} />
        </Sheet>
      )}

      {ready && details && (
        <RideDetails key={details} rideId={details} refreshKey={version} uid={uid} meName={me.name} places={places} onClose={() => setDetails(null)} onChanged={refreshAll}
          onOpenProfile={setProfileId} onSafety={() => { setDetails(null); go("safety"); }} />
      )}

      {ready && profileId && <PublicProfile userId={profileId} onClose={() => setProfileId(null)} />}

      {ready && notif.popup && !view && !details && !profileId && (
        <div className="toast-wrap" role="status" aria-live="polite">
          <NotificationCard n={notif.popup} popup onAccept={acceptReq} onReject={rejectReq} onView={viewRide} onDismiss={notif.dismissPopup} />
        </div>
      )}

      {snack && <div className="snack" role="status">{snack}</div>}
    </>
  );
}
