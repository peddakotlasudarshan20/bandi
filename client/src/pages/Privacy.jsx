export default function Privacy() {
  return (
    <div className="wrap page prose">
      <h1>Privacy</h1>
      <h2>What Bandi keeps</h2>
      <p>
        Your name, mobile number, email address and town. Your trips, loads and the prices you report. A record of actions
        such as signing in or joining a lorry. Your password is stored only as a hash, which cannot be read back.
      </p>
      <p>
        If you arrange a lorry: the driver’s name, mobile number, number plate and UPI ID. Ask the driver before you add them.
      </p>
      <h2>If you continue with Google</h2>
      <p>
        Google gives Bandi your name, your email address and an account number. Bandi uses them only to sign you in and to
        write to you about your trips. It cannot read your Gmail, your contacts or anything else in your Google account.
      </p>
      <h2>Who can see it</h2>
      <p>
        Anyone can see your name, crop and weight on a lorry, and your name beside a price you report. Your mobile number is
        shown only to farmers on the same lorry, and so are the driver’s details. The Bandi admin can see your account and the record of actions. Bandi does
        not sell your details or show adverts.
      </p>
      <h2>Payments</h2>
      <p>
        You pay the driver from your own UPI app. Bandi never handles the money and does not see your bank or UPI details. It
        keeps only what you say: that you paid, and how much.
      </p>
      <h2>Where it is</h2>
      <p>
        The data is in a MongoDB Atlas database in Mumbai. The site runs on Vercel, and Gmail delivers the emails. Bandi sets
        one cookie, which keeps you signed in for seven days.
      </p>
      <h2>Changing or deleting your details</h2>
      <p>Reply to any email from Bandi and ask. Your account and its details will be removed.</p>
    </div>
  );
}
