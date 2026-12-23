# Changelog

All notable changes to the "git-worktrees-native" extension will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.1.2] - 2026-12-23

### Changed
- Search keywords, so the extension is easier to find.
- README: a screenshot replaces the logo, and the outdated build badge is gone.

## [1.1.1] - 2026-12-22

### Fixed
- Picking an existing workspace branch in **Add Worktree** checks out that branch. It used to detach `HEAD`, or create a branch named `refs/heads/refs/heads/<name>`.
- Adding or duplicating a worktree works when repositories sit side by side. All but the first used to fail, because each wanted the same folder. The folder is now `<repo>-<branch>` when `<branch>` is taken.
- A new branch with the same name as a tag or commit is created, instead of detaching `HEAD` there.
- Duplicating a branch whose name has no characters usable in a folder name shows a clear error.
- The tooltip of a bare repository no longer says `Commit: undefined`.

### Changed
- New icon.

## [1.1.0] - 2026-07-17

### Added
- Add a worktree to several repositories at once, with branch suggestions from the workspace.
- `Git Worktrees: Duplicate to Other Repositories...` on a worktree's right-click menu.

## [1.0.0] - 2026-07-17

### Added
- Initial release of Git Worktrees Native.
- Added Tree View in the Source Control (SCM) panel to list repositories and worktrees.
- Added `Git Worktrees: Add Worktree` command with safe input validation.
- Added `Git Worktrees: Remove Worktree` command.
- Added `Git Worktrees: Switch Worktree` command.
- Multi-repository workspace support.
- Fully tested core Git parsing logic.
- Integration test suite for robust end-to-end verification.
