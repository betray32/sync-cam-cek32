<div align="center">

<img src="docs/mascot.webp" width="280" alt="SyncCam's fox mascot, with a camera shutter turning on its chest">

# SyncCam

**Connect your camera. Your photos, RAW files and videos land where they belong.**

![Windows 10 and 11](https://img.shields.io/badge/Windows-10%20%7C%2011-7c5cd6?style=flat-square)
![macOS beta](https://img.shields.io/badge/macOS-beta-7c5cd6?style=flat-square)
![Version 1.5.1](https://img.shields.io/badge/version-1.5.1-35f0e0?style=flat-square)
![English and Spanish](https://img.shields.io/badge/languages-English%20%7C%20Espa%C3%B1ol-ff7a72?style=flat-square)
![Proprietary license](https://img.shields.io/badge/license-proprietary-32286b?style=flat-square)

<img src="docs/demo.webp" width="860" alt="SyncCam waits for a camera, shows the files from both cards, copies them, confirms the result and shows the device details">

</div>

## What it does

SyncCam waits quietly next to the clock. When you connect a camera, a card reader or an external drive, it opens, shows what is inside and copies what you choose into a tidy folder:

```text
D:\
└── Camara 20261227
    ├── videos          MP4, MOV, MXF…
    └── img             JPG, HEIF, PNG…
        └── raw         ARW, CR3, NEF, RAF, DNG…
```

## Features

**Made for real cameras**
- Two memory cards appear as one camera. SyncCam works out which one holds photos and which one holds videos, and shows them together or separately. Cameras with a single card work just as well.
- Works with Mass Storage and MTP connections, card readers, USB sticks, SSDs and any folder.
- Eject button to unplug safely: a camera lets go of all its cards at once, and the shutter opens when you can unplug it. With a card reader it asks whether to take out only the card or the whole reader.

**Meet your gear**
- A details page draws your camera and opens its lens to the aperture you use most. Hover over the chart and the blades follow.
- Shutter count, firmware, battery at your last shot and the lens you used, when the camera records them.
- What fills each card, and about how many more shots fit.
- Which ISO values, focal lengths and hours of the day you shoot at.
- A read speed test that tells you when a USB 2.0 cable is holding you back.

**See before you copy**
- Thumbnails grouped by day, including RAW files. RAW and JPG of the same shot are stacked as one.
- Full-size viewer with video playback and shooting data: camera, lens, aperture, shutter speed and ISO.
- Already imported files are marked, so you only copy what is new.

**Fast hands**
- Right-click anything, from a photo to a whole day or a device, for a menu that opens right at the pointer.
- 30 keyboard shortcuts, with a lit-up keyboard map in Settings. Press <kbd>F1</kbd> to see it.
- Scroll over an open photo to zoom in right where you point, with the percentage and a small map of where you are. Double-click for actual size.
- Connect a camera you already imported and SyncCam tells you what is new, what you already copied and where it went.
- Open the destination folder with one click, even while it is still copying.

**Organized your way**
- Five ready-made folder styles, each with a preview of how it gets filled: classic, album, daily, for editing, or all together.
- Nine folder name formats, plus a builder for your own with date, event, device or camera model.
- One folder per import or one per shooting day.
- Rename files on import, and keep both files, only the RAW or only the JPG of each pair.

**Careful with your files**
- Every copy is compared with the original using SHA-256.
- Nothing is ever deleted from the camera, and nothing is ever overwritten on your computer.
- SyncCam refuses to write to a camera card, even if it takes the drive letter of your usual destination.
- Optional second copy to another drive.

**Hands-free**
- Automatic import per device, start with the computer, and eject when finished.
- English and Spanish, one click apart.

## Screenshots

| Both cards, one camera | The shutter opens as files are copied |
| --- | --- |
| ![Files from two cards with the destination panel](docs/library.webp) | ![Import progress shown as a camera shutter](docs/import.webp) |

| Your camera, up close | Every shortcut on one keyboard |
| --- | --- |
| ![Device details with the camera drawing, cards and charts, using sample data](docs/device.webp) | ![Keyboard map in Settings](docs/shortcuts.webp) |

## Good to know

- SyncCam runs on Windows 10 and 11. The macOS version is in beta: it reads cameras in Mass Storage mode, card readers and drives, but not MTP connections. It is not notarized by Apple, so the first time you need to allow it in System Settings, Privacy & Security.
- Some video formats, such as 10-bit 4:2:2, may not play inside the app. They are copied normally, and one click opens them in your own player.
- MTP connections do not show thumbnails in the grid. For the best experience, set your camera's USB mode to Mass Storage.

## Bugs and ideas

[Open an issue](https://github.com/betray32/sync-cam-cek32/issues/new/choose). Pull requests are not accepted.

## License

Copyright © 2026 CEK32. All rights reserved.

The source code is public so it can be read, but SyncCam is not open source. You may not copy, modify, redistribute or reuse it without written permission. See [LICENSE](LICENSE).

SyncCam is built with [Electron](https://www.electronjs.org), [ExifTool](https://exiftool.org) and [exiftool-vendored](https://github.com/photostructure/exiftool-vendored.js), and uses the Familjen Grotesk and Instrument Sans typefaces.
