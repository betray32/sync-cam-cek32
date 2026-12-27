<div align="center">

<img src="docs/mascot.webp" width="280" alt="SyncCam's fox mascot, with a camera shutter turning on its chest">

# SyncCam

**Connect your camera. Your photos, RAW files and videos land where they belong.**

![Windows 10 and 11](https://img.shields.io/badge/Windows-10%20%7C%2011-7c5cd6?style=flat-square)
![Version 1.0.0](https://img.shields.io/badge/version-1.0.0-35f0e0?style=flat-square)
![English and Spanish](https://img.shields.io/badge/languages-English%20%7C%20Espa%C3%B1ol-ff7a72?style=flat-square)
![Proprietary license](https://img.shields.io/badge/license-proprietary-32286b?style=flat-square)

<img src="docs/demo.webp" width="860" alt="SyncCam waits for a camera, shows the files from both cards, copies them and confirms the result">

</div>

## What it does

SyncCam waits quietly next to the Windows clock. When you connect a camera, a card reader or an external drive, it opens, shows what is inside and copies what you choose into a tidy folder:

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
- Eject button to unplug safely.

**See before you copy**
- Thumbnails grouped by day, including RAW files.
- Full-size viewer with video playback and shooting data: camera, lens, aperture, shutter speed and ISO.
- Already imported files are marked, so you only copy what is new.

**Organized your way**
- Eight folder name formats, plus a builder for your own with date, event, device or camera model.
- One folder per import or one per shooting day.
- Rename files on import, and keep both files, only the RAW or only the JPG of each pair.

**Careful with your files**
- Every copy is compared with the original using SHA-256.
- Nothing is ever deleted from the camera, and nothing is ever overwritten on your PC.
- Optional second copy to another drive.

**Hands-free**
- Automatic import per device, start with Windows, and eject when finished.
- English and Spanish, one click apart.

## Screenshots

| Both cards, one camera | The shutter opens as files are copied |
| --- | --- |
| ![Files from two cards with the destination panel](docs/library.webp) | ![Import progress shown as a camera shutter](docs/import.webp) |

## Good to know

- SyncCam is for Windows 10 and 11.
- Some video formats, such as 10-bit 4:2:2, may not play inside the app. They are copied normally, and one click opens them in your own player.
- MTP connections do not show thumbnails in the grid. For the best experience, set your camera's USB mode to Mass Storage.

## Bugs and ideas

[Open an issue](https://github.com/betray32/sync-cam-cek32/issues/new/choose). Pull requests are not accepted.

## License

Copyright © 2026 CEK32. All rights reserved.

The source code is public so it can be read, but SyncCam is not open source. You may not copy, modify, redistribute or reuse it without written permission. See [LICENSE](LICENSE).

SyncCam is built with [Electron](https://www.electronjs.org), [ExifTool](https://exiftool.org) and [exiftool-vendored](https://github.com/photostructure/exiftool-vendored.js), and uses the Familjen Grotesk and Instrument Sans typefaces.
