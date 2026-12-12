import "./styles/landing.css";

const STEPS = [
  ["Bol do ya likh do", "“Ramesh ko 500 udhaar diya.” Hindi, Hinglish ya English mein, AI hisaab samajh leta hai."],
  ["Doosra confirm kare", "Ramesh ko request jaati hai. Jab wo confirm karta hai, entry pakki ho jaati hai."],
  ["Payment ka record", "Paisa lautne par dono taraf confirm hota hai. Koi jhagda nahi, koi purani copy nahi."]
];

const AUDIENCE = [
  ["Dukandaar", "Udhaar yaad rakhna band. Customer ka baaki hisaab ek tap mein, voice se entry."],
  ["Wholesaler aur distributor", "Kis dukandaar se kitna baaki hai, kaun late hai, ek hi screen par."],
  ["Dost aur parivaar", "Chhota-bada udhaar bhi saaf rahe, bina rishte mein khatas ke."]
];

const MONEY = ["₹ INR", "Rp IDR", "₦ NGN", "R$ BRL", "৳ BDT", "$ USD"];

export default function Landing({ onLogin, onSignup, onGuest }) {
  return (
    <div className="lp">
      <header className="lp-nav">
        <a className="lp-brand" href="#top">Dukaan AI</a>
        <nav aria-label="Sections">
          <a href="#how">How it works</a>
          <a href="#who">Who it's for</a>
          <a href="#trust">Trust score</a>
        </nav>
        <div className="lp-nav-actions">
          <button className="lp-link" onClick={onLogin}>Log in</button>
          <button className="lp-btn" onClick={onSignup}>Get started</button>
        </div>
      </header>

      <main id="top">
        <section className="lp-hero">
          <div className="lp-hero-copy">
            <h1>Udhaar ka hisaab, dono taraf se confirmed.</h1>
            <p>
              Dukaan AI chhote business ka udhaar voice se likhta hai, doosre
              party se confirm karwata hai, aur payment history ko ek bharosemand
              record banata hai.
            </p>
            <div className="lp-cta">
              <button className="lp-btn lp-big" onClick={onSignup}>Create free account</button>
              <button className="lp-ghost lp-big" onClick={onGuest}>Try with your voice</button>
            </div>
            <p className="lp-note">Account ke bina bhi try kar sakte hain. Card ya bank detail nahi chahiye.</p>
          </div>

          <div className="lp-card" aria-label="Example of a confirmed udhaar">
            <div className="lp-said">
              <span className="lp-mic" aria-hidden="true">●</span>
              “Ramesh ko paanch sau rupaye udhaar diye”
            </div>
            <div className="lp-row">
              <div>
                <strong>Ramesh Traders</strong>
                <small>Udhaar given</small>
              </div>
              <b>₹500.00</b>
            </div>
            <ol className="lp-checks">
              <li className="lp-done">Aapne record kiya</li>
              <li className="lp-confirm">Ramesh ne confirm kiya</li>
            </ol>
            <div className="lp-balance"><span>Ramesh ka baaki</span><b>₹1,250.00</b></div>
          </div>
        </section>

        <section className="lp-money" aria-label="Currencies">
          <p>Ek hi network, har desh ki currency mein</p>
          <ul>{MONEY.map((m) => <li key={m}>{m}</li>)}</ul>
        </section>

        <section id="how" className="lp-section">
          <h2>Teen step, koi copy nahi</h2>
          <ol className="lp-steps">
            {STEPS.map(([t, d], i) => (
              <li key={t}><span>{i + 1}</span><h3>{t}</h3><p>{d}</p></li>
            ))}
          </ol>
        </section>

        <section id="who" className="lp-section lp-alt">
          <h2>Jo log udhaar par kaam karte hain, unke liye</h2>
          <div className="lp-who">
            {AUDIENCE.map(([t, d]) => (<div key={t}><h3>{t}</h3><p>{d}</p></div>))}
          </div>
        </section>

        <section id="trust" className="lp-section lp-trust">
          <div>
            <h2>Time par paisa dene wale ki pehchaan</h2>
            <p>
              Har confirmed payment ek repayment record banata hai. Dheere dheere
              ye record batata hai kaun bharosemand hai. Aage chalkar yahi record
              supplier credit aur loan ka aadhar banega.
            </p>
          </div>
          <div className="lp-score" role="img" aria-label="Sample repayment record: 18 of 20 paid on time">
            <b>90%</b>
            <span>20 mein se 18 payment time par</span>
            <i style={{ "--w": "90%" }} />
          </div>
        </section>

        <section className="lp-final">
          <h2>Aaj ka udhaar, aaj hi confirm karein</h2>
          <button className="lp-btn lp-big" onClick={onSignup}>Create free account</button>
        </section>
      </main>

      <footer className="lp-foot">
        <span>Dukaan AI</span>
        <span>Aapka data sirf aapke account mein rehta hai.</span>
      </footer>
    </div>
  );
}
