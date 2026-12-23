# Establish Gryn's signing identities (first release)

**Do not create or send passwords, signing private keys, keystore backups or certificate exports in chat, GitHub, shared email or CRM.** Use an organisation-controlled trusted signing workstation, authorised custodian and encrypted independent backup. Record only the public signer certificate SHA-256 fingerprints and release evidence in the release record.

## Android — establish ownership and check continuity
1. Determine whether previously installed GII CRM is a browser-installed web app or a native APK. For native APKs, verify the certificate fingerprint of the previously distributed APK before planning a replacement. A new key will not match a differently signed existing APK; do not uninstall or erase user data to force an update. If no prior production signer exists, document the controlled first native installation/migration.
2. On an authorised workstation with a JDK, create one organisation-owned release keystore **outside the repository**, using a location chosen by its custodian. Example (the command prompts interactively for the password):
   ```sh
   keytool -genkeypair -v -keystore /secure/offline/path/gryn-crm-release.jks -alias gryn-crm-release -keyalg RSA -keysize 3072 -validity 10000
   ```
   Use a strong unique password, save the recovery information through the organisation's approved secure password-management process, and create an encrypted offline backup. Ensure at least two authorised custodians can recover it without copying the private key into a chat or repository. Use the same approved key for future releases of this package unless a supported key migration is planned.
3. Download the **unsigned** APK from the exact approved candidate CI run on the trusted workstation. Verify alignment with Android SDK build-tools 35.0.0, then sign locally with the approved keystore. Use the signed output name exactly:
   ```sh
   zipalign -c -P 16 -v 4 GII-CRM-1.0.3-unsigned.apk
   apksigner sign --ks /secure/offline/path/gryn-crm-release.jks --ks-key-alias gryn-crm-release --out GII-CRM-1.0.3.apk GII-CRM-1.0.3-unsigned.apk
   apksigner verify --verbose --print-certs GII-CRM-1.0.3.apk
   ```
   Record the public certificate SHA-256 digest independently from the keystore's certificate and compare it with the package. Do not sign the CI test/debug APK. Confirm the signed APK retains package ID com.grynindex.crm, version 1.0.3 and version code 10003.

## Windows — establish a trusted publisher
1. Obtain an organisation-owned, publicly trusted code-signing identity from a suitable certificate authority or managed signing provider. Verify eligibility, identity-validation requirements and actual costs before committing; do not buy a certificate or service without owner approval. A self-signed development certificate is not a trusted public distribution substitute.
2. Use the provider's documented secure signing process. Sign the actual published GRYN.CRM.exe **before** packaging it in the Inno Setup installer. Then sign the final GII-CRM-Setup-1.0.3.exe. Use SHA-256 signatures and the provider's supported trusted timestamp method.
3. Verify the installer and installed executable Authenticode status plus signer certificate SHA-256 against the independently approved publisher certificate. A signed outer installer alone is insufficient. Keep private signing material in the provider's protected environment, not GitHub source or artifact files. Signing tooling frequently depends on the chosen provider; configure it only after that choice is approved.

## Automated verification and release approval
- The read-only workflow **Verify signed native release (no publication)** accepts the public certificate fingerprints and exact version. When available on the default branch, manually dispatch it against the exact release source commit after an authorised owner uploads the two signed artifacts to a **draft** GitHub release v1.0.3 explicitly targeting that full commit SHA. Do not publish the draft.
- The workflow downloads only the expected filenames, checks the Android signature/package/version/non-debuggable status, and verifies the Windows installer and installed binary signatures/version on a disposable hosted runner.
- Combined evidence yields an *unpublished* proposed manifest. It does not commit, deploy, release, notify users or grant access.
- Physical Windows and Android upgrade acceptance, matching published bytes and SHA-256, verified recovery point and owner approval remain required before distribution.
- If a trusted Windows signer is not yet available, users can continue using the CRM in the browser or its browser-installed web app rather than bypassing Windows trust protections. Existing native users must not be told a new package is available while the release is unpublished.
