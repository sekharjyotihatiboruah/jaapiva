export default function Help({ onClose, onPrivacy }) {
  return (
    <div className="card help">
      <h2>How Jaapiva works</h2>
      <ol>
        <li><strong>Hosts</strong> post a ride with the stops they pass and how many seats they’re offering.</li>
        <li><strong>Travellers</strong> search, then ask for a seat.</li>
        <li>The Host <strong>accepts or declines</strong>. Acceptance opens in-app chat for that booking.</li>
        <li>Agree the exact meeting spot in Jaapiva chat.</li>
      </ol>

      <h3>Please follow these rules</h3>
      <ul>
        <li><strong>Share fuel, not profit.</strong> The amount is a fuel contribution between neighbours, not a taxi fare.</li>
        <li><strong>Stay safe.</strong> Meet in a public place and tell someone at home who you are riding with and the vehicle number.</li>
        <li><strong>Hosts:</strong> carry a valid licence, take only as many people as you have seats, and make sure Travellers on a bike wear a helmet.</li>
        <li><strong>Cancel early</strong> if your plans change, so others are not left waiting.</li>
        <li><strong>Keep numbers private.</strong> Avoid sharing phone numbers in messages and ride notes.</li>
        <li><strong>Report problems</strong> with the Report a problem button. Reports are reviewed, and accounts can be suspended.</li>
      </ul>
      <p className="hint">Jaapiva is a noticeboard that connects neighbours. Hosts submit identity and vehicle documents for review. In an emergency, call <strong>112</strong>.</p>
      <button className="link" type="button" onClick={onPrivacy}>Privacy and terms</button>
      <button className="primary" onClick={onClose}>Got it</button>
    </div>
  );
}
