# Install System Rad 0.5.0

1. In WordPress 7.0 or later with PHP 8.0 or later, open **Plugins → Add New → Upload Plugin**.
2. Upload `system-rad.zip`, install it, and activate System Rad.
3. Insert the desired System Rad block in the WordPress editor and preview the page.

System Rad registers nine blocks — Atomic Laboratory, Discovery of X-Rays, Electromagnetic Induction Laboratory, Energy Laboratory, Magnetic Field Laboratory, Matter Playground, Positioning Laboratory, Skeletal Anatomy Laboratory and System Rad Diagnostic.

Allow room for the archive, extraction and a backup. Check the WordPress upload limit, PHP upload and POST limits and any web-server request limit. If uploads are limited, extract the verified archive privately and install the single system-rad folder under wp-content/plugins using your normal deployment tools. Back up the site first and activate through Plugins. Enable PHP zip (ZipArchive) for package transfers and automatic restore backups.

## Positioning

Fresh activation publishes 54 methods with 72 reference tables, 312 exposure rows, 48 illustrations and 25 radiographs. Related-view comparisons retain their source and limitations. Existing databases take precedence. Use **System Rad → Positioning Manager** for all routine authoring. The desktop Desk and manual refresh commands are retired. Import & export accepts legacy Desk JSON for review as drafts. In Gutenberg choose all projections or a restricted set. Existing unconfigured blocks retain UE07.

Save Draft, preview and Publish Changes separately. New attachments default to website use subject to license, attribution and technical checks. Previously withheld files require review. Include in portable distribution is independent. Website publication alone grants no redistribution permission.

Use Revisions to restore a snapshot as a draft. General → Restore Projection Defaults or Import & export → Restore All Defaults requests a private download first and creates drafts without changing published records. Confirm that the download completed and retain it offline. To activate the bundled dataset in one step on an existing site, choose **Restore and publish all defaults**. This supersedes current drafts and publications for bundled methods. Both bulk actions preserve revision history and leave custom methods alone. Reactivation preserves an existing database.

Portable ZIPs contain eligible published content for draft import. Private exports contain editorial revisions and evidence and can reference original files outside the archive. They are not portable imports. Back up the complete database separately for Pages, settings and revision tables. Full site recovery also requires matching plugin files, uploads, other site files and separately protected sources. Never publish private exports.

## Configure Discovery of X-Rays

The film itself is supplied separately. The plugin includes the poster, English captions, and archival credits for the **105-second Scientific Narrator V3** cut.

- For a site-wide default, open **Settings → Media → Discovery of X-Rays film**. Select or upload the film with the WordPress Media Library, or enter a direct HTTP or HTTPS video URL, then save.
- For an individual block, use **Film source** in the block sidebar. You can select or upload a video, enter an external video URL, or return to the site default. A block without its own source follows the site default.
- Use the approved cut to keep the supplied captions and credits aligned. An external host must allow playback by a native HTML video player. On HTTPS sites, use an HTTPS media URL.
- On a new site, transfer the film to that site's Media Library and choose it again if attachment IDs differ. The plugin resolves the attachment URL through WordPress.

Before configuration, the public block displays its poster and credits with a short availability message.

## Skeletal Anatomy Laboratory

Insert **Skeletal Anatomy Laboratory** on a WordPress Page. Published pages support signed-out visitors. Explore includes 29 bones and segments per side. Locate and Name it provide unscored practice with 41 technical targets. Static views and a text directory are available without WebGL. Independent anatomical qualification remains pending.

Choose Anatomical region in Laboratory settings. The five bilateral families offer 18 configurations including the default Hand & Wrist, Fingers, Thumb, Hand, Wrist, Forearm, Elbow, Humerus, Shoulder, Scapula, Clavicle, AC Joints, Toes, Foot, Calcaneus, Ankle, Tibia and Fibula, and Knee. Interactive 3D requires WebGL2. Practice remains unscored. No separate data installation or owner configuration is needed. See [attribution and adaptations](blocks/skeletal-anatomy-laboratory/hand-wrist/NOTICE.txt).

BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International.
