import LegalPage, { Contact, Part } from "@/components/legal/LegalPage";

export const metadata = {
  alternates: { canonical: "/privacy" },
  title: "Privacy policy",
  description: "What Canvico collects, why, and how to ask for it to be changed or deleted.",
};

// Every statement here describes what the site and its API do today. Change the page when they do.
export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy policy">
      <p className="mt-8">
        Canvico is an online gallery of original art and the artists who make it. This page says what we collect when
        you use the site, what we do with it and what you can ask of us.
      </p>

      <Part title="What we collect">
        <ul>
          <li>
            <strong>Your account:</strong> your name, email address and password. The password is stored only as a
            one-way hash, never as readable text. An account can also hold a profile photo and your location.
          </li>
          <li>
            <strong>Artist accounts:</strong> when we set one up we enter your name, email address, location and artist
            details, and give you a temporary password to change. Artists can add a display name, medium, years of
            practice, a statement, profile and cover images, and artworks with their images, details and prices.
          </li>
          <li>
            <strong>Sign-in records:</strong> when you sign in we keep the IP address and browser description (user
            agent) of that session, when it was used, and when you last logged in. We use this to keep accounts secure.
          </li>
          <li>
            <strong>Orders:</strong> when you buy an artwork we keep the order (the artwork, the amount, its status and
            dates) and the delivery name, phone number and address you enter. We use them to arrange delivery and to
            answer questions about your order. The artist whose work you bought can see that it was ordered and its
            status, but not your delivery address.
          </li>
          <li>
            <strong>Administration:</strong> actions our administrators take on accounts are logged, with the email
            addresses involved.
          </li>
        </ul>
        <p>You can browse the public pages without an account.</p>
      </Part>

      <Part title="Signing in with Google">
        <p>
          If you use “Sign in with Google”, Google gives us your name, email address and profile picture. We use them
          only to sign you in and to set up your Canvico account. If an account with that email address already exists,
          you are signed in to it. We do not receive your Google password and we do not access your Gmail, contacts,
          files or other Google data.
        </p>
      </Part>

      <Part title="How we use it">
        <p>
          We use this information to run your account, to keep the site secure and to show artists’ work. We do not
          sell your personal information.
        </p>
      </Part>

      <Part title="What is public">
        <p>
          An artist’s page can be seen by anyone: display name, profile and cover images, medium, years of practice,
          statement, any website or Instagram link on the profile, and published artworks with their images, details
          and prices. Email addresses and locations are not shown publicly.
        </p>
      </Part>

      <Part title="Cookies and browser storage">
        <ul>
          <li>
            One sign-in cookie keeps you logged in. Scripts on the page cannot read it, and it lasts up to 7 days at a
            time.
          </li>
          <li>
            Your browser’s local storage holds a note that you have signed in on this device. It contains no password
            or sign-in key.
          </li>
          <li>
            If you pick a currency for price estimates, local storage also remembers that choice, and the country found
            from your IP address (kept for a day).
          </li>
        </ul>
        <p>We do not use advertising or analytics cookies.</p>
      </Part>

      <Part title="Services we rely on">
        <ul>
          <li>Railway hosts the site and its database, and may keep technical logs of requests.</li>
          <li>
            Cloudinary stores and delivers uploaded images. Uploads are re-saved without hidden details such as the
            place a photo was taken.
          </li>
          <li>Google provides the sign-in button on the log in and sign up pages.</li>
          <li>
            Razorpay processes payments. You enter your card or other payment details in Razorpay’s own window, so we
            do not see or store them. Razorpay tells us whether a payment succeeded and gives us a payment reference,
            and it receives your name, email address and phone number to process the payment, under its own policies.
          </li>
          <li>
            Once a day, your browser asks Cloudflare’s public trace service which country your IP address is in, to
            pick the currency for price estimates. Only your own IP address is sent, and the answer is kept in local
            storage.
          </li>
          <li>The virtual gallery is shown inside the page by FlipHTML5.</li>
        </ul>
        <p>
          These services receive technical information such as your IP address when your browser or our servers use
          them, and handle it under their own policies. Some artwork images may be loaded from other websites. We may
          also disclose information if the law requires it.
        </p>
      </Part>

      <Part title="Keeping, seeing, correcting and deleting your information">
        <p>
          We keep account information while your account exists. You can ask for a copy of your information, ask us to
          correct it, or ask us to delete your account. There is no delete button on the site yet, so we do this by
          hand when you ask. Some records, such as the log of administrator actions, may be kept afterwards.
        </p>
        <Contact lead="To ask for any of these, " />
      </Part>

      <Part title="Changes">
        <p>If this policy changes, we will update this page and the date at the top.</p>
      </Part>
    </LegalPage>
  );
}
