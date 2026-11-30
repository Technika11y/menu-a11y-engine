# Changelog

All notable changes to this project are documented here.
Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/); versioning follows
[Semantic Versioning](https://semver.org/).

## [Unreleased]

## [0.2.0-alpha] — 2026-11-30

### Added
- `lint --sarif` (SARIF 2.1.0): each finding's JSON path is its logical location and leads the
  alert message.
  Results carry a stable fingerprint so separate findings stay separate alerts; file paths are
  written repo-relative (never an absolute path).

### Security
- `allergens: null` was read as an empty list — a claim of *no* major allergens — and the menu would
  render. Wrongly shaped allergens, items and sections are now lint errors (`item-allergens-invalid`,
  `menu-invalid-shape`), so `render` refuses the menu. Found in the 2026-11-30 re-audit.

### Fixed
- Unreadable or malformed menus exit 2 with a message instead of a stack trace.
- Unknown options, a stray extra argument, or `render --sarif` are usage errors (exit 2) instead of
  being silently ignored.

## [0.1.0-alpha]

### Added
- Initial pre-alpha release. The README status table is the authoritative list of what works,
  what is heuristic, and what is not built.
