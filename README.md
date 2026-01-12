# pop-lingo 🌐

**pop-lingo** is a lightweight, system-wide hover translation and dictionary tool built with Electron for Linux. It provides instant translations, detailed dictionary insights, and grammar information with a performance-focused approach.

## ✨ Features

- **🖱️ Instant Hover Mode:** Translate selected text instantly with a 1ms response goal, just like TransHover.
- **📖 Rich Dictionary Data:** More than just translation—get definitions, examples, synonyms, antonyms, and phonetics.
- **⚡ System-Wide Integration:** Works in any application via `xclip`/`xsel`.
- **⌨️ Customizable Shortcuts:** Trigger translations with `Alt+T` or your preferred combination.
- **📌 Smart UI:** Pinnable popup window, auto-hide functionality, and adjustable delay.
- **🔄 Background Operation:** Minimalist tray icon presence with autostart support.
- **🌍 Multi-language Support:** Powered by Google Translate API.

## 🚀 Requirements

- **Linux** (X11 environment)
- **Node.js** 18+
- **Clip tools:** `xclip` or `xsel` (required to read selected text)

## 📦 Installation

```bash
# Clone the repository
git clone https://github.com/hasanhuseyinyetkiner/pop-lingo.git
cd pop-lingo

# Install xclip (if not already installed)
sudo apt update && sudo apt install xclip

# Install dependencies
npm install

# Start the application
npm start
```

## 🛠️ Usage

1. **Launch:** Run `npm start`. The app will minimize to the tray.
2. **Select Text:** Highlight any English text in any application (browser, terminal, editor).
3. **Translate:** 
   - **Hover:** If enabled, just wait a brief moment for the popup.
   - **Shortcut:** Press `Alt+T` to trigger manually.
4. **Interact:** Click the pin icon to keep the window open, or use the tray menu to toggle features.

## ⚙️ Configuration

Access the settings via the tray icon:
- **Target Language:** Set your preferred destination language.
- **Hover Mode:** Toggle instant translation on/off.
- **Auto-Hide:** Automatically close the popup after a set duration.
- **Shortcut:** Customize the global translation key.

## 🤝 Contributing

Contributions are welcome! Feel free to open issues or submit pull requests.

## 📜 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.
