# Aegis Browser 🛡️

Aegis is a secure, privacy-focused desktop web browser built with Electron and React. Designed for users who prioritize anonymity and data protection, Aegis features a suite of built-in privacy tools including an integrated Tor network client, ephemeral identities, and disposable email generation.

## 🚀 Key Features

- **Built-in Tor Network Integration**: Seamlessly toggle anonymous routing without needing external proxies.
- **Ephemeral Identities**: Generates unique browser fingerprints, spoofed user agents, and random screen resolutions on every startup to prevent tracking.
- **Disposable Email Generator**: A built-in disposable email client (`mail.tm` integration) that provides temporary, memory-resident inboxes destroyed upon app closure.
- **Privacy Dashboard**: A dedicated interface to monitor your anonymity score, track blocked trackers, and manage your current routing state (Direct vs Tor vs VPN).
- **Zero Persistence Mode**: Strict memory-only storage by default, leaving no traces on your hard drive after exiting.

## 🛠️ Technology Stack

- **Framework**: [Electron](https://www.electronjs.org/) + [React](https://reactjs.org/)
- **Build Tool**: [Vite](https://vitejs.dev/)
- **Language**: TypeScript
- **Styling**: Tailwind CSS & Framer Motion for fluid UI interactions.
- **Backend IPC**: Context Bridge for secure communication between Main and Renderer processes.

## 📦 Installation & Running Locally

1. Clone this repository.
2. Install dependencies:
   ```bash
   npm install
   ```
3. Run the development server:
   ```bash
   npm run dev
   ```
   *Note: This utilizes `concurrently` to launch both the Electron main process and the Vite renderer.*

## 🔒 Security Architecture

- **Strict Isolation**: The browser utilizes Electron's isolated context and disables dangerous features (e.g., node integration in renderer).
- **Tor Controller**: The built-in `TorController` automatically fetches, verifies, and runs the official Tor Expert Bundle in a sandboxed, hidden process.

## 📜 License

[MIT License](LICENSE)
