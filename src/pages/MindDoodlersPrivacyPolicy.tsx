import { ReactElement } from "react";
import { Helmet } from "react-helmet";

const MindDoodlersPrivacyPolicy: React.FC = (): ReactElement => {
  return (
    <div className="container mx-auto px-4 py-8">
      <Helmet>
        <title>Privacy Policy - MindDoodlers: The Broken World</title>
        <meta
          name="description"
          content="Privacy Policy for MindDoodlers: The Broken World (com.minddoodlers.brokenworld) Android game."
        />
      </Helmet>

      <div className="max-w-4xl mx-auto bg-white p-6 md:p-8 rounded-lg shadow-md text-gray-800">
        <h1 className="text-3xl font-bold mb-2">
          Privacy Policy — MindDoodlers: The Broken World
        </h1>
        <p className="text-sm text-gray-500 mb-6">
          Package ID: <code>com.minddoodlers.brokenworld</code> &middot; Effective Date: 10-12-2026
        </p>

        <div className="space-y-6 leading-relaxed">
          <section>
            <p className="mb-4">
              Thank you for playing <strong>MindDoodlers: The Broken World</strong> (&ldquo;the Game&rdquo;).
              Your privacy is important to us. This Privacy Policy explains how information is handled when you
              use the MindDoodlers mobile application.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-3">1. Information We Collect</h2>
            <p className="mb-3">
              <strong>We do not collect, store, transmit, or sell any personal data.</strong>
            </p>
            <ul className="list-disc list-inside space-y-1.5">
              <li>No account registration, login, name, email address, or phone number is required.</li>
              <li>No precise or approximate device location is accessed or collected.</li>
              <li>No contacts, camera, microphone, photos, or local files are accessed.</li>
              <li>No third-party analytics SDKs or third-party advertising networks are integrated in the Game.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-3">2. Local On-Device Gameplay &amp; Preferences</h2>
            <p>
              All 3D rendering, audio playback, and gameplay progress run locally on your device. Any temporary
              preferences during play (such as frame-rate mode or audio mute state) remain strictly on your device
              and are never sent to external servers.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-3">3. Permissions &amp; Network Access</h2>
            <p>
              The Android application container includes standard WebView network capability
              (<code>INTERNET</code>) for runtime compatibility; however, the Game runs offline using bundled
              assets and does not transmit personal information or usage telemetry over the internet.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-3">4. Third-Party Services</h2>
            <p>
              When you download the Game from Google Play, Google Play Services may process standard store
              installation, crash, or device compatibility telemetry subject to Google&apos;s own Privacy Policy. We do
              not receive personally identifiable information from Google Play.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-3">5. Children&apos;s Privacy</h2>
            <p>
              MindDoodlers: The Broken World is designed to be safe for players of all ages. Because we do not
              collect personal information from any user, we do not knowingly or unknowingly collect personal data
              from children under 13 (or the applicable age in your jurisdiction).
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-3">6. Changes to This Privacy Policy</h2>
            <p>
              If future updates add optional online features (such as cloud saves or leaderboards), we will update
              this Privacy Policy and our Google Play Data Safety disclosures prior to releasing those features.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-3">7. Contact Us</h2>
            <p className="mb-2">
              If you have any questions about this Privacy Policy or the Game, please contact us:
            </p>
            <ul className="list-disc list-inside space-y-1">
              <li>
                Email:{" "}
                <a href="mailto:dokiranaorg@gmail.com" className="text-blue-600 hover:underline">
                  dokiranaorg@gmail.com
                </a>
              </li>
              <li>
                Address: 2-4-1113/75/A Nimboli Adda, Kachiguda, Hyderabad, Telangana, India - 500027
              </li>
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
};

export default MindDoodlersPrivacyPolicy;
