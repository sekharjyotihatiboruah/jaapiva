import { CONTACT, GRIEVANCE } from "./lib/config.js";

export default function Privacy({ onClose }) {
  return (
    <div className="card help">
      <h2>Privacy and terms</h2>

      <h3>What we keep</h3>
      <p>The name you choose, an optional photo and short bio, the mobile number you use to log in, the rides you post, seat requests you send or receive, notifications about them, reviews, and any reports about a ride or a person.</p>
      <p>If you choose to get verified, we also keep the documents you upload: an identity document (and a selfie for older submissions), and the registration certificate (RC) of each vehicle, with its registration number, model and colour. If you add trusted contacts, we keep their names and numbers.</p>

      <h3>How your number is used</h3>
      <p>To verify your mobile number or help you reset your password, and to let a Host and a Dost contact each other <strong>after the Host accepts a request</strong>. Your number is not shown to anyone else in the app.</p>

      <h3>Who can see what</h3>
      <ul>
        <li>Other signed-in users can see the name, photo and bio you chose, your rating and reviews, whether you are verified, and the rides and requests that involve them. Photos are stored with a web link: anyone who has the exact link can open the photo, but the app shows links only to signed-in users.</li>
        <li><strong>Identity and RC documents are private.</strong> Only you and the Jaapiva administrators can open them. They are never shown to other users.</li>
        <li>A vehicle's registration number is shown only to the host and to Dosts whose request was accepted.</li>
        <li>Your trusted contacts are visible only to you. A trip link you share shows the trip, the host, the vehicle and the route to whoever has the link, with no phone numbers. You can stop a link at any time, and it stops by itself when its time is up.</li>
        <li>The organiser of Jaapiva can see data in the database, including phone numbers and reports, to keep the service safe.</li>
        <li>Login codes are sent by text message. The sender may be an ordinary mobile number.</li>
        <li>Your data is stored with Supabase, a cloud database service.</li>
      </ul>

      <h3>Your choices</h3>
      <ul>
        <li><strong>See and correct:</strong> tap your photo (top right) to see your number, change your name, photo and bio.</li>
        <li><strong>Delete:</strong> your profile, then Delete my account, removes your name, photo, number, rides, requests, verification documents, vehicles, trusted contacts and share links. Reports that involve you are kept without your name, so safety reviews are not lost.</li>
        <li><strong>Leave any time.</strong> You can stop using the app whenever you like.</li>
      </ul>

      <h3>How long we keep it</h3>
      <p>While your account exists. We do not yet delete old rides automatically. Delete your account, or ask us to, and your data is removed.</p>

      <h3>Security</h3>
      <p>Data travels over encrypted connections (HTTPS). Phone numbers are kept in a protected table that the app cannot read directly. Verification documents are kept in private storage.</p>

      <h3>Reports</h3>
      <p>Reports are kept so they can be reviewed. If someone breaks the rules, the organiser may suspend their account.</p>

      <h3>Contact</h3>
      <p>{CONTACT ? <>Questions or requests: <strong>{CONTACT}</strong>.</> : "Ask the person who invited you to the pilot."}</p>
      {GRIEVANCE.email && (
        <p><strong>Grievance officer:</strong> {GRIEVANCE.name}, {GRIEVANCE.email}{GRIEVANCE.address && `, ${GRIEVANCE.address}`}</p>
      )}

      <h3>Using Jaapiva</h3>
      <ul>
        <li>Follow the rules on the Help screen. Fuel contributions are shared costs, not fares.</li>
        <li>Jaapiva only connects neighbours. Verification badges show that documents were reviewed. They are not a guarantee of safety, so use your own judgement.</li>
        <li>You are responsible for your own safety and for following traffic and vehicle laws.</li>
      </ul>
      <button className="primary" onClick={onClose}>Close</button>
    </div>
  );
}
