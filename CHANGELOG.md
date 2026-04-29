# Changelog

## [0.1.0-beta] - 2026-04-24

### Added
- **Core Anonymity Engine**: Implemented Tor routing and circuit rotation.
- **Identity Vault**: AES-256-GCM encrypted storage with PBKDF2 key derivation.
- **Anti-Fingerprinting**: Mouse humanization, scroll jitter, and typing variance simulations.
- **Threat Intelligence**: Real-time IP reputation checks and Tor block detection.
- **Privacy Dashboard**: Centralized view for session metrics and blocked trackers.
- **Onboarding Flow**: 3-step first-run security configuration.
- **Export Audit**: Local HTML privacy report generation.
- **Emergency Clear**: One-click session destruction and circuit reset.

### Security
- Added local-only crash reporting to `app.getPath('logs')`.
- Hardened WebRTC leak prevention.
- Implemented 5-minute inactivity auto-lock for the Identity Vault.
