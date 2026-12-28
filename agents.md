# System Rad development and release workflow

## Local project references

- Read [WSFive MASTER](docs/WSFive-MASTER.md) in full when resuming WSFive work. It is the single active master for architecture, scientific governance, the production roadmap and workstream handoffs. Treat earlier architecture locks and the Codex Master Handoff as historical references only.
- Check the current implementation and milestone evidence before reporting status. Follow the specific authorized assignment for development and publication. Roadmap entries alone grant no permission to start work or release changes.
- The local **Magnetism lab visual references** collection contains the eight Gemini mockups and their companion design rationale PDF. Use them for apparatus and layout reference. Derive experiment scope from the authorized milestone directive and scientific behavior from validated models.
- Keep the master, historical handoffs, mockups and design rationale private. Exclude them from the Git staging checkout and installable ZIP.

## Approved Module Preservation

Once a module is owner-approved, its validated scientific behavior, graphical composition, interaction architecture, and styling become the canonical reference. Future development must not redesign, refactor, or alter that module without explicit owner authorization. New modules should reuse proven techniques without forcing every experiment into the same layout.

- **Journal 01 A.1(a) Matter — approved.** The canonical Matter Playground is CODEX-007G with the final piston-edge refinement (`system-rad/matter-playground`, block version `0.1.9`).
- **Journal 01 A.1(b) Energy — approved.** The canonical Energy Laboratory is CODEX-011 (`system-rad/energy-laboratory`, block version `0.1.4`). The preservation rule applies to Inclined Ramp, Drop Tower, and Pendulum & Work Carriage, including each experiment's calculations, apparatus, and interactions.

## Workspace and GitHub

- Develop and test System Rad in the live DevKinsta plugin directory. Discover the site directory from the workspace.
- Use the separate checkout at `git/system-rad/` under the DevKinsta public directory for Git operations. The remote is [GLWalker/system-rad](https://github.com/GLWalker/system-rad) and the push branch is `main`.
- For an authorized push, preview the sync and update the staging checkout with the complete set of current publishable project changes, including deletions. Preserve the checkout's Git metadata. Review additions, modifications, and deletions before committing. Include eligible changes left from earlier tasks in the same push.
- Use the existing `git/system-rad/` checkout and replace existing release artifacts at their established paths. Create a differently named checkout or ZIP only for a major change or when specifically instructed.
- Include project agent files and documentation in GitHub. The repository is public. Keep credentials, trade secrets, restricted source material, local intake, backups, runtime data, and machine-specific files out of the checkout. Review documentation and new files for these exclusions before each push.
- Put incoming code and task briefs in `import/`. Integrate approved material into the appropriate project location when assigned. Keep the intake directory local.
- Whenever a source informs or supplies System Rad content, data, visuals, or implementation, record it in `README.md` under the relevant module or asset in the same change. Include its role, a direct public link where available, and applicable credit or reuse terms. Identify private references by title and role while keeping the files private.

## Installable distribution

- Build `system-rad.zip` separately from the GitHub file set and keep it beside the staging checkout. Build and verify a clean archive before overwriting the existing `system-rad.zip`.
- Include an installable `system-rad/` root, required runtime code and assets, and the license and required third-party notices. At minimum, verify `system-rad.php`, `src/Autoloader.php`, and `src/Plugin.php` in the archive.
- Exclude `docs/`, agent guidance, the development README, `import/`, Git metadata, backups, test and development tooling, secrets, and runtime data. Inspect the archive listing before replacing the existing artifact.
- The current shared DevKinsta backup helper uses the staging tree as ZIP input and has theme-specific documentation filtering. Use separate checkout and archive filters for System Rad and verify both outputs before using a shared helper for this project.
