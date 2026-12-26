# Installing the app on an iPhone

Without a Mac, and without a paid Apple Developer account. GitHub builds an
unsigned app, and [SideStore](https://sidestore.io) signs it on the phone with a
free Apple ID.

For everyday development you don't need any of this. `npm start` and Expo Go are
enough.

## Once: set up SideStore

Follow [SideStore's own guide](https://docs.sidestore.io/docs/installation/install).
It changes often, so if it disagrees with this page, it is right. On Windows:

1. Install iTunes and [iloader](https://github.com/nab138/iloader).
2. Connect the iPhone, unlock it and tap **Trust**.
3. In iloader, sign in with your Apple ID and choose **Install SideStore
   (Stable)**. With two-factor authentication, you need an
   [app-specific password](https://support.apple.com/en-us/HT204397).
4. On the phone, trust the certificate under **VPN & Device Management**.
5. Turn on **Developer Mode** under **Privacy & Security**. It is only there after
   SideStore has been installed.
6. Install **LocalDevVPN**. It has to be connected whenever you install or refresh.

## Installing a build

1. Open the [builds](https://github.com/choytr/where-da-bus/actions/workflows/ios-ipa.yml).
   Every push to `main` makes one. For another branch, press **Run workflow**.
2. Open the newest green one, and download **app-ipa**.
3. **Unzip it.** SideStore needs the `.ipa` inside.
4. Copy it to the phone: in iTunes, open **File Sharing**, choose **SideStore**,
   and drag the file there. This also works without internet. iCloud Drive or
   AirDrop are fine too.
5. Connect LocalDevVPN.
6. In SideStore, open **My Apps**, tap **+** and choose the file.

The app then asks for an API key. It stays on the phone when you install a newer
build.

## Every week: refresh

A free Apple ID only signs for 7 days. **After that, the app opens and closes
right away**, without a message. To prevent that, refresh it in SideStore, with
LocalDevVPN connected. You don't need the computer for it. Installing a new build
also starts the 7 days again.

## If something doesn't work

| What happens                               | What to do                                          |
| ------------------------------------------ | --------------------------------------------------- |
| The app closes as soon as it opens         | Refresh it. The 7 days are over.                    |
| Installing fails                           | Connect LocalDevVPN, and check Developer Mode.      |
| SideStore isn't in iTunes' File Sharing    | Unlock the phone, and check that it trusts the computer. |
| SideStore can't connect after an iOS update | [Replace the pairing file](https://docs.sidestore.io/docs/advanced/pairing-file) with iloader. |
| It says there are too many apps            | A free Apple ID allows three, and SideStore is one. |
