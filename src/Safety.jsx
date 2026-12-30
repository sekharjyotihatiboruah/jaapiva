import BackButton from "./BackButton.jsx";
import { useCallback, useEffect, useState } from "react";
import { supabase } from "./lib/supabase.js";
import { useConfirm } from "./lib/confirm.jsx";
import { Icon } from "./lib/ui.jsx";

// "98765 43210", "+91 98765 43210" and "09876543210" all become 919876543210.
export function normPhone(input) {
  const d = String(input).replace(/\D/g, "").replace(/^(91|0)(?=\d{10}$)/, "");
  return /^[6-9]\d{9}$/.test(d) ? "91" + d : null;
}

export function useContacts() {
  const [contacts, setContacts] = useState(null);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    const { data, error } = await supabase.from("trusted_contacts").select("id, name, phone").order("created_at");
    if (error) return setError("Could not load your trusted contacts.");
    setError(""); setContacts(data);
  }, []);
  useEffect(() => { load(); }, [load]);
  return { contacts, error, reload: load };
}

function ContactForm({ contact, onDone, onCancel }) {
  const [name, setName] = useState(contact?.name ?? "");
  const [phone, setPhone] = useState(contact ? contact.phone.slice(-10) : "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function save(e) {
    e.preventDefault();
    setError("");
    const p = normPhone(phone);
    if (name.trim().length < 2) return setError("Enter a name.");
    if (!p) return setError("Enter a valid 10-digit mobile number.");
    setBusy(true);
    const row = { name: name.trim(), phone: p };
    const { error } = contact
      ? await supabase.from("trusted_contacts").update(row).eq("id", contact.id)
      : await supabase.from("trusted_contacts").insert(row);
    setBusy(false);
    if (error) return setError(error.message.includes("up to 5") ? "You can keep up to 5 trusted contacts." : "Could not save. Please try again.");
    onDone();
  }

  return (
    <form className="vform" onSubmit={save}>
      <label>Name<input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="e.g. Maa" autoComplete="off" /></label>
      <label>Mobile number
        <div className="phone-row"><span className="prefix">+91</span>
          <input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="numeric" maxLength={14} placeholder="98xxxxxxxx" autoComplete="off" /></div>
      </label>
      {error && <p className="msg err" role="alert">{error}</p>}
      <div className="btns"><button type="button" onClick={onCancel}>Cancel</button><button className="primary" disabled={busy}>{busy ? "Saving…" : "Save contact"}</button></div>
    </form>
  );
}

export function TrustedContacts({ onChange }) {
  const { contacts, error, reload } = useContacts();
  const confirm = useConfirm();
  const [form, setForm] = useState(null);       // "new" or a contact being edited
  const changed = () => { setForm(null); reload(); onChange?.(); };

  async function remove(c) {
    const ok = await confirm({
      title: `Remove ${c.name}?`, danger: true, confirmLabel: "Remove contact", cancelLabel: "Keep contact",
      message: "Links you already sent them keep working until they expire. You can stop any link from the trip's Share screen.",
    });
    if (!ok) return;
    await supabase.from("trusted_contacts").delete().eq("id", c.id);
    changed();
  }

  return (
    <div className="contacts">
      {error && <p className="msg err" role="alert">{error}</p>}
      {contacts === null && !error && <div className="skel" />}
      {contacts?.length === 0 && form !== "new" && <p className="hint">No trusted contacts yet. Add someone who should know where you are travelling.</p>}
      {contacts?.map((c) => (
        <div className="crow" key={c.id}>
          {form?.id === c.id ? <ContactForm contact={c} onDone={changed} onCancel={() => setForm(null)} /> : (
            <>
              <span className="cavatar" aria-hidden="true"><Icon name="user" size={20} /></span>
              <div className="who"><strong>{c.name}</strong><span className="sub">+{c.phone}</span></div>
              <button className="link" onClick={() => setForm(c)}>Edit</button>
              <button className="link danger" onClick={() => remove(c)}>Remove</button>
            </>
          )}
        </div>
      ))}
      {form === "new" ? <ContactForm onDone={changed} onCancel={() => setForm(null)} />
        : contacts && contacts.length < 5 && <button className="outline" onClick={() => setForm("new")}>+ Add a trusted contact</button>}
    </div>
  );
}

export default function SafetyCentre({ onBack }) {
  return (
    <div className="safety">
      <div className="sos" role="region" aria-label="Emergency">
        <span className="sos-icon" aria-hidden="true"><Icon name="alert" size={26} /></span>
        <div>
          <h2>In an emergency, call 112</h2>
          <p>112 is India's single emergency number. It connects you to police, ambulance and fire services.</p>
        </div>
        <a className="sosbtn" href="tel:112" aria-label="Call 112 now"><Icon name="phone" size={20} /> Call 112</a>
      </div>

      <section className="card">
        <h2>Trusted contacts</h2>
        <p className="hint">People you can share a trip with. They get a private link that shows your trip, the host and the vehicle, and it stops working when you say or when time runs out.</p>
        <TrustedContacts />
      </section>

      <section className="card">
        <h2>Ride safely</h2>
        <ul className="tips">
          <li><strong>Before you go:</strong> check the vehicle matches the model, colour and number shown on the ride, and share the trip with someone you trust.</li>
          <li><strong>Look for the badges.</strong> A verified host has had their identity and vehicle documents reviewed. It helps, but use your own judgement too.</li>
          <li><strong>Meet in a public place</strong> and tell someone at home who you are riding with.</li>
          <li><strong>Wear a helmet</strong> on two-wheelers, and ride only as many people as the seats allow.</li>
          <li><strong>Something wrong?</strong> Open the ride or the request and tap <em>Report a problem</em>. Our team reviews every report.</li>
        </ul>
      </section>
      <BackButton onClick={onBack} />
    </div>
  );
}
