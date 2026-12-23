# Install System Rad

1. In WordPress 7.0 or later with PHP 8.0 or later, open **Plugins → Add New → Upload Plugin**.
2. Upload `system-rad.zip`, install it, and activate System Rad.
3. Insert the desired System Rad block in the WordPress editor and preview the page.

System Rad includes Matter Playground, Energy Laboratory, the Interactive Periodic Table, the Magnetic Field Laboratory, the Electromagnetic Induction Laboratory, and the Discovery of X-Rays film block.

## Configure Discovery of X-Rays

The film itself is supplied separately. The plugin includes the poster, English captions, and archival credits for the **105-second Scientific Narrator V3** cut.

- For a site-wide default, open **Settings → Media → Discovery of X-Rays film**. Select or upload the film with the WordPress Media Library, or enter a direct HTTP or HTTPS video URL, then save.
- For an individual block, use **Film source** in the block sidebar. You can select or upload a video, enter an external video URL, or return to the site default. A block without its own source follows the site default.
- Use the approved cut to keep the supplied captions and credits aligned. An external host must allow playback by a native HTML video player. On HTTPS sites, use an HTTPS media URL.
- On a new site, transfer the film to that site's Media Library and choose it again if attachment IDs differ. The plugin resolves the attachment URL through WordPress.

Before configuration, the public block displays its poster and credits with a short availability message.
